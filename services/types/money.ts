/**
 * Money, as kheengz-laravel serves it (docs/payments.md; workspace D12, D14, D22, D28, D41). The enums mirror
 * app/Enums.
 */

/** App\Enums\Gateway: Kheengz's own wallets. Card goes through MarzPay. */
export type Gateway = "MarzPay" | "OlyCash";

/** App\Enums\PaymentStatus. */
export type PaymentStatus = "Pending" | "Successful" | "Failed";

/** App\Enums\PaymentPurpose. */
export type PaymentPurpose = "Order" | "Debt";

/** App\Enums\PayoutStatus. */
export type PayoutStatus = "Queued" | "Sent" | "Paid" | "Failed";

/** App\Enums\LedgerKind: signed, above zero the shop's, below zero off it. */
export type LedgerKind =
  | "Sale"
  | "Gateway fee"
  | "Commission"
  | "Service fee"
  | "Payout fee"
  | "Payout"
  | "Payout returned"
  | "Commission owed"
  | "Refund"
  | "Commission returned"
  | "Debt paid"
  | "Adjustment";

export const LEDGER_KINDS: LedgerKind[] = [
  "Sale", "Gateway fee", "Commission", "Service fee", "Payout fee", "Payout", "Payout returned",
  "Commission owed", "Refund", "Commission returned", "Debt paid", "Adjustment",
];

/** PaymentResource. */
export interface Payment {
  id: string;
  reference: string;
  purpose: PaymentPurpose;
  order?: { number: string; buyer_name: string } | null;
  shop?: { id: string; name: string } | null;
  gateway: Gateway;
  is_sandbox: boolean;
  method: "Mobile Money" | "Card";
  phone: string | null;
  amount: number;
  gateway_fee: number;
  status: PaymentStatus;
  provider_reference: string | null;
  provider_code: string | null;
  failure_reason: string | null;
  is_duplicate: boolean;
  refund_due: boolean;
  paid_at: string | null;
  refunded_at: string | null;
  refund_reference: string | null;
  refunded_by?: string | null;
  created_at: string;
}

/** PayoutResource. */
export interface Payout {
  id: string;
  reference: string;
  shop?: { id: string; name: string };
  gateway: Gateway;
  is_sandbox: boolean;
  method: "Mobile Money" | "Bank";
  destination: string;
  account_name: string;
  amount: number;
  fee: number;
  status: PayoutStatus;
  attempts: number;
  provider_reference: string | null;
  failure_reason: string | null;
  sent_at: string | null;
  paid_at: string | null;
  failed_at: string | null;
  retried_by?: string | null;
  created_at: string;
}

/** ShopLedgerEntryResource. */
export interface LedgerEntry {
  id: string;
  kind: LedgerKind;
  amount: number;
  shop_order?: { id: string; reference: string } | null;
  payout_id: string | null;
  payment_id: string | null;
  note: string | null;
  created_at: string;
}

/** GET shops/{shop}/money. */
export interface ShopMoney {
  shop: { id: string; name: string; phone: string | null };
  balance: number;
  owed: number;
  /** What a debt prompt asks for: at least the gateway's minimum; the rest stays as credit. */
  debt_to_pay: number;
  held: number;
  limits: { amount: number; days: number };
  owing_since: string | null;
  pay_by: string | null;
  hidden_at: string | null;
  warned_at: string | null;
  destination: { label: string; status: string } | null;
  payout_blocker: string | null;
  payout_in_flight: Payout | null;
  debt_payment: Payment | null;
  accepts_mobile_money: boolean;
  accepts_card: boolean;
  terms: { commission_bps: number; fixed_fee_per_order: number; service_fee_per_order: number };
  platform: { gateways: Gateway[]; card_enabled: boolean; sandbox: boolean };
  /** Owners pay debts and choose payment methods; Kheengz (`manage payments`) adjusts and pays out. */
  can: { own: boolean; manage: boolean };
}

/** GET money/overview. */
export interface MoneyOverview {
  held_for_shops: number;
  owed_by_shops: number;
  shops_owing: number;
  shops_hidden: number;
  commission_earned: number;
  refunds_due: { count: number; amount: number };
  payouts_failed: number;
  payouts_in_flight: number;
  payments_pending: number;
  marzpay_balance: number | null;
  marzpay_balance_error: string | null;
  sandbox: boolean;
}

/** GET money/shops. */
export interface ShopBalance {
  id: string;
  name: string;
  slug: string;
  balance: number;
  owing_since: string | null;
  hidden_at: string | null;
  warned_at: string | null;
}
