"use client";

import { useSyncExternalStore } from "react";

/**
 * The buyer's cart, kept in this browser only (D33): no account, nothing on the server until checkout. Each line is
 * a variant and a quantity; the rest (name, photo, price) is only for drawing the cart before the API prices it
 * again (checkout/quote), so a price that changed since is never charged. Tabs stay in step through the `storage`
 * event. docs/orders.md.
 */

export interface CartLine {
  variant_id: string;
  quantity: string;
  product_name: string;
  product_slug: string;
  label: string;
  shop_slug: string;
  shop_name: string;
  unit: { name: string; plural: string; allows_decimals: boolean };
  price: number;
  photo_url: string | null;
}

const KEY = "kheengz-cart";
/** The API takes at most this many lines in one checkout (Checkout::MAX_LINES). */
export const MAX_LINES = 50;
const EMPTY: CartLine[] = [];

let lines: CartLine[] | null = null;
const listeners = new Set<() => void>();

function read(): CartLine[] {
  if (lines !== null) return lines;
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? "[]");
    lines = Array.isArray(parsed) ? (parsed as CartLine[]).filter((l) => typeof l?.variant_id === "string" && Number(l.quantity) > 0) : [];
  } catch {
    lines = [];
  }
  return lines;
}

function write(next: CartLine[]) {
  lines = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage full or blocked (private mode): the cart still works for this page.
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      lines = null;
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** The cart's lines; empty on the server and while hydrating. */
export function useCart(): CartLine[] {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

/** A quantity as the API takes it: up to three decimals, no trailing zeros. */
export function tidyQuantity(value: number): string {
  return String(Math.round(value * 1000) / 1000);
}

/** Adds to a line already in the cart, or adds the line. False when the cart is full. */
export function addToCart(line: CartLine): boolean {
  const current = read();
  const existing = current.find((l) => l.variant_id === line.variant_id);
  if (!existing && current.length >= MAX_LINES) return false;
  write(existing
    ? current.map((l) => (l.variant_id === line.variant_id ? { ...line, quantity: tidyQuantity(Number(l.quantity) + Number(line.quantity)) } : l))
    : [...current, line]);
  return true;
}

export function setQuantity(variantId: string, quantity: string) {
  write(read().map((l) => (l.variant_id === variantId ? { ...l, quantity } : l)));
}

export function removeFromCart(variantIds: string[]) {
  write(read().filter((l) => !variantIds.includes(l.variant_id)));
}

export function cartCount(cart: CartLine[]): number {
  return cart.length;
}
