"use client";

import { useSyncExternalStore } from "react";
import type { BuyerOrder, BuyerProfile, CartLineInput, Fulfilment, MarketplacePaymentMethod, PhoneCode, PlaceOption, Quote, ShopChoice } from "@/services/types/orders";
import type { Gateway } from "@/services/types/money";

/**
 * Buying from the browser (docs/orders.md): the buyer token kept after the phone code (90 days, D40), and one
 * function per public buying endpoint. Plain fetch, not the dashboard's axios client: no session, and the token goes
 * in `X-Buyer-Token`. A refused token is forgotten, so the next step asks for the phone again.
 */

const API = (process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000/api").replace(/\/$/, "");
const TOKEN_KEY = "kheengz-buyer";

let token: string | null | undefined;
const listeners = new Set<() => void>();

function readToken(): string | null {
  if (token === undefined) {
    try {
      token = window.localStorage.getItem(TOKEN_KEY);
    } catch {
      token = null;
    }
  }
  return token;
}

/** The token now, outside React (after a code is confirmed). */
export function currentBuyerToken(): string | null {
  return readToken();
}

export function setBuyerToken(next: string | null) {
  token = next;
  try {
    if (next) window.localStorage.setItem(TOKEN_KEY, next);
    else window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Blocked storage: the token lasts for this page.
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The buyer token, or null; null on the server and while hydrating. */
export function useBuyerToken(): string | null {
  return useSyncExternalStore(subscribe, readToken, () => null);
}

/** A refusal from the API: its one plain sentence, and the field errors when there are any. */
export class BuyerApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly errors: Record<string, string[]> = {},
  ) {
    super(message);
  }

  /** The first message for a field, if the API named it. */
  field(name: string): string | undefined {
    return this.errors[name]?.[0];
  }
}

const ORDER_KEYS = "kheengz.order-keys";

/**
 * The orders placed in this browser without a code (D47): each order's number with the key the browser made for it
 * (its checkout id), newest first. The key opens that one order (X-Order-Key); every order of a phone needs the code.
 */
export function placedHere(): { number: string; key: string; placed_at: string }[] {
  if (typeof window === "undefined") return [];
  try {
    const list = JSON.parse(window.localStorage.getItem(ORDER_KEYS) ?? "[]") as { number: string; key: string; placed_at: string }[];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function rememberOrder(number: string, key: string) {
  const rest = placedHere().filter((o) => o.number !== number);
  window.localStorage.setItem(ORDER_KEYS, JSON.stringify([{ number, key, placed_at: new Date().toISOString() }, ...rest].slice(0, 50)));
}

const orderKey = (number: string) => placedHere().find((o) => o.number === number)?.key ?? null;

async function call<T>(method: "GET" | "POST", path: string, body?: unknown, number?: string): Promise<T> {
  const current = readToken();
  const key = number ? orderKey(number) : null;
  let response: Response;
  try {
    response = await fetch(`${API}/v1/public/${path}`, {
      method,
      headers: { Accept: "application/json", ...(body === undefined ? {} : { "Content-Type": "application/json" }), ...(current ? { "X-Buyer-Token": current } : {}), ...(key ? { "X-Order-Key": key } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new BuyerApiError("No connection. Check your internet and try again.", 0);
  }
  const json = (await response.json().catch(() => ({}))) as { message?: string; errors?: Record<string, string[]> } & T;
  if (!response.ok) {
    if (response.status === 401 && current) setBuyerToken(null);
    const first = json.errors ? Object.values(json.errors)[0]?.[0] : undefined;
    throw new BuyerApiError(first ?? json.message ?? "Something went wrong. Try again.", response.status, json.errors ?? {});
  }
  return json;
}

export interface PlaceInput {
  checkout_id: string;
  name: string;
  /** Without a confirmed phone (D47): the buyer's number, required. */
  phone?: string | null;
  email?: string | null;
  delivery_area_id: string | null;
  street?: string | null;
  directions?: string | null;
  note?: string | null;
  lines: CartLineInput[];
  shops: Record<string, ShopChoice>;
  source?: string | null;
  referrer?: string | null;
  /** Paying online: the wallet for Mobile Money, and the number to prompt (the buyer's own when left out). */
  gateway?: Gateway | null;
  pay_phone?: string | null;
}

export const buyerApi = {
  /** Find your place (D42): any place by name once typed, else the places shops deliver to; 20 a page. */
  deliveryAreas: async (search: string, page = 1) =>
    call<{ data: PlaceOption[]; meta: { current_page: number; last_page: number; total: number } }>("GET", `delivery-areas?${new URLSearchParams({ ...(search ? { search } : {}), page: String(page) })}`),
  quote: async (lines: CartLineInput[], areaId: string | null, shops: Record<string, { fulfilment?: Fulfilment | null; payment_method?: MarketplacePaymentMethod | null }>) =>
    (await call<{ data: Quote }>("POST", "checkout/quote", { lines, delivery_area_id: areaId, shops })).data,
  startCode: async (phone: string) => (await call<{ data: PhoneCode }>("POST", "phone-codes", { phone })).data,
  resendCode: async (codeToken: string) => (await call<{ data: PhoneCode }>("POST", `phone-codes/${codeToken}/resend`)).data,
  confirmCode: async (codeToken: string, code: string) => {
    const data = (await call<{ data: { buyer_token: string; buyer: BuyerProfile } }>("POST", `phone-codes/${codeToken}/confirm`, { code })).data;
    setBuyerToken(data.buyer_token);
    return data.buyer;
  },
  me: async () => (await call<{ data: BuyerProfile }>("GET", "buyer")).data,
  /** The order stands even when the prompt was refused: `payment_error` says why, to try again on the order page. */
  place: async (input: PlaceInput) => call<{ message: string; data: BuyerOrder; payment_error: string | null }>("POST", "orders", input),
  pay: async (number: string, gateway: Gateway | null, payPhone: string | null) =>
    (await call<{ data: BuyerOrder }>("POST", `orders/${encodeURIComponent(number)}/pay`, { gateway, pay_phone: payPhone }, number)).data,
  /** The sandbox phone (PAYMENT_DRIVER=sandbox): no money moves. */
  sandbox: async (number: string, paymentId: string, outcome: "approve" | "decline") =>
    (await call<{ data: BuyerOrder }>("POST", `orders/${encodeURIComponent(number)}/payments/${paymentId}/sandbox`, { outcome }, number)).data,
  mine: async (page: number) => call<{ data: BuyerOrder[]; meta: { total: number; current_page: number; last_page: number } }>("GET", `orders?page=${page}`),
  show: async (number: string) => (await call<{ data: BuyerOrder }>("GET", `orders/${encodeURIComponent(number)}`, undefined, number)).data,
  track: async (phone: string, number: string) => (await call<{ data: BuyerOrder }>("POST", "orders/track", { phone, number })).data,
  cancel: async (number: string, sequence: number, reason: string | null) =>
    (await call<{ data: BuyerOrder }>("POST", `orders/${encodeURIComponent(number)}/parts/${sequence}/cancel`, { reason }, number)).data,
};
