import axiosAPI from "../axiosApi";
import { cleanParams } from "../types/api";
import type { Paginated } from "../types/kheengz";
import type { Gateway, LedgerEntry, MoneyOverview, Payment, Payout, ShopBalance, ShopMoney } from "../types/money";
import type { ShopOrder } from "../types/orders";

/**
 * Money in the dashboard (docs/payments.md; workspace D41): a shop's balance, ledger and payouts, paying what it owes,
 * and Kheengz's payments, payouts and refunds. One function per endpoint of kheengz-laravel routes/api.php.
 */

type Params = Record<string, string | number | boolean | undefined | null>;
type Saved<T> = { message: string; data: T };

// ── A shop's money ────────────────────────────────────────────────────────────

export async function getShopMoney(shopId: string) {
  const { data } = await axiosAPI.get<{ data: ShopMoney }>(`/v1/shops/${shopId}/money`);
  return data.data;
}

export async function getShopLedger(shopId: string, params: Params = {}) {
  const { data } = await axiosAPI.get<Paginated<LedgerEntry>>(`/v1/shops/${shopId}/ledger`, { params: cleanParams(params) });
  return data;
}

export async function getShopPayouts(shopId: string, params: Params = {}) {
  const { data } = await axiosAPI.get<Paginated<Payout>>(`/v1/shops/${shopId}/payouts`, { params: cleanParams(params) });
  return data;
}

export async function saveShopPaymentMethods(shopId: string, payload: { accepts_mobile_money: boolean; accepts_card: boolean }) {
  const { data } = await axiosAPI.put<Saved<ShopMoney>>(`/v1/shops/${shopId}/payment-methods`, payload);
  return data;
}

/** A Mobile Money prompt for what the shop owes (at least the gateway's minimum). */
export async function payShopDebt(shopId: string, payload: { gateway: Gateway; phone: string }) {
  const { data } = await axiosAPI.post<Saved<Payment>>(`/v1/shops/${shopId}/pay-debt`, payload);
  return data;
}

/** The sandbox phone for a debt payment: no money moves. */
export async function sandboxShopPayment(shopId: string, paymentId: string, outcome: "approve" | "decline") {
  const { data } = await axiosAPI.post<{ data: Payment }>(`/v1/shops/${shopId}/payments/${paymentId}/sandbox`, { outcome });
  return data.data;
}

export async function adjustShopLedger(shopId: string, payload: { amount: number; note: string }) {
  const { data } = await axiosAPI.post<Saved<LedgerEntry>>(`/v1/shops/${shopId}/ledger/adjustments`, payload);
  return data;
}

export async function payOutShop(shopId: string) {
  const { data } = await axiosAPI.post<Saved<Payout>>(`/v1/shops/${shopId}/payouts`);
  return data;
}

// ── Kheengz's money ───────────────────────────────────────────────────────────

export async function getMoneyOverview() {
  const { data } = await axiosAPI.get<{ data: MoneyOverview }>("/v1/money/overview");
  return data.data;
}

export async function getShopBalances(params: Params = {}) {
  const { data } = await axiosAPI.get<Paginated<ShopBalance>>("/v1/money/shops", { params: cleanParams(params) });
  return data;
}

export async function getPayments(params: Params = {}) {
  const { data } = await axiosAPI.get<Paginated<Payment>>("/v1/payments", { params: cleanParams(params) });
  return data;
}

export type RefundPayload = { refund_reference: string; refunded_at?: string | null };

/** Record that money which landed with nothing to pay for was sent back. */
export async function refundPayment(paymentId: string, payload: RefundPayload) {
  const { data } = await axiosAPI.post<Saved<Payment>>(`/v1/payments/${paymentId}/refund`, payload);
  return data;
}

export async function getPayouts(params: Params = {}) {
  const { data } = await axiosAPI.get<Paginated<Payout>>("/v1/payouts", { params: cleanParams(params) });
  return data;
}

export async function retryPayout(payoutId: string) {
  const { data } = await axiosAPI.post<Saved<Payout>>(`/v1/payouts/${payoutId}/retry`);
  return data;
}

export async function getRefunds(params: Params = {}) {
  const { data } = await axiosAPI.get<Paginated<ShopOrder>>("/v1/refunds", { params: cleanParams(params) });
  return data;
}

/** Record that a cancelled or returned part paid online was refunded to the buyer. */
export async function recordRefund(shopOrderId: string, payload: RefundPayload) {
  const { data } = await axiosAPI.post<Saved<ShopOrder>>(`/v1/shop-orders/${shopOrderId}/refund`, payload);
  return data;
}
