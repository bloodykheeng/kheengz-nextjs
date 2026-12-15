/**
 * Orders, as kheengz-laravel serves them (docs/orders.md, docs/payments.md; workspace D7, D33, D34, D40, D41). The
 * enums mirror app/Enums.
 */

import type { Gateway, PaymentStatus } from "./money";

/** App\Enums\ShopOrderStatus. */
export type ShopOrderStatus =
  | "Awaiting payment"
  | "Placed"
  | "Confirmed"
  | "Packed"
  | "Out for delivery"
  | "Ready for collection"
  | "Delivered"
  | "Collected"
  | "Cancelled"
  | "Returned";

export const OPEN_STATUSES: ShopOrderStatus[] = ["Awaiting payment", "Placed", "Confirmed", "Packed", "Out for delivery", "Ready for collection"];

/** App\Enums\Fulfilment. */
export type Fulfilment = "Delivery" | "Collect";

/** App\Enums\PaymentMethod. Mobile Money and card are paid online, in one payment per order (D41). */
export type PaymentMethod = "Pay on delivery" | "Mobile Money" | "Card" | "Cash" | "Mobile Money to the shop";

/** The ways a buyer pays at the marketplace's checkout (App\Enums\PaymentMethod::marketplace()). */
export type MarketplacePaymentMethod = Extract<PaymentMethod, "Pay on delivery" | "Mobile Money" | "Card">;

/** App\Enums\OrderChannel: how an order came (D49). Cash and Mobile Money to the shop are for sales the shop records. */
export type OrderChannel = "Marketplace" | "Walk-in" | "Phone call" | "WhatsApp";

/** App\Enums\OrderActor. */
export type OrderActor = "Buyer" | "Shop" | "Kheengz" | "Automatic";

/** Order::summary(). */
export type OrderSummary = "Awaiting payment" | "In progress" | "Completed" | "Cancelled" | "Closed";

// ── Delivery areas ────────────────────────────────────────────────────────────

/** GET public/delivery-areas?search=: a place a buyer can choose, named as they read it ("Ntinda, Nakawa division, Kampala"). */
export interface PlaceOption {
  id: string;
  name: string;
  level: string;
  label: string;
}

/** A place on Kheengz's one list (D42): a tree as deep as each country needs, read a level or a search at a time. */
export interface DeliveryArea {
  id: string;
  parent_id: string | null;
  name: string;
  /** Its level, as its country names it: Country, Region, District, Parish. */
  level: string;
  latitude: string | null;
  longitude: string | null;
  is_active: boolean;
  /** With its page's lineage: 1 for a country. */
  depth?: number;
  label?: string;
  /** Top first, for the trail. */
  ancestors?: { id: string; name: string }[];
  places_count?: number;
  shops_count?: number;
  updated_at: string | null;
}

/** GET delivery-areas/{id}: the place, and what places inside it are usually called. */
export interface DeliveryAreaDetail {
  data: DeliveryArea;
  child_level: string | null;
}

/** A shop's terms on a place, covering everything under it; the nearest place with terms wins (D42). */
export interface ShopDeliveryArea {
  id: string;
  delivery_area_id: string;
  /** False: not delivered here, though a place above it is. */
  delivers: boolean;
  fee: number | null;
  usual_time: string | null;
  allows_pay_on_delivery: boolean;
  pay_on_delivery_up_to: number | null;
  place?: { id: string; name: string; level: string; label: string; is_active: boolean };
  updated_at: string | null;
}

/** GET/PUT shops/{shop}/delivery. */
export interface ShopDelivery {
  allows_pickup: boolean;
  places_count: number;
  delivering_count: number;
  max_places: number;
}

export type DeliveryAreaRequestStatus = "Pending" | "Added" | "Declined";
export const DELIVERY_AREA_REQUEST_STATUSES: DeliveryAreaRequestStatus[] = ["Pending", "Added", "Declined"];

/** A shop asking for a place the list lacks (D42). */
export interface DeliveryAreaRequest {
  id: string;
  shop_id: string;
  name: string;
  parent_id: string;
  note: string | null;
  status: DeliveryAreaRequestStatus;
  delivery_area_id: string | null;
  answer: string | null;
  decided_at: string | null;
  created_at: string;
  shop?: { id: string; name: string };
  parent?: { id: string; name: string; level: string; label: string };
  area?: { id: string; name: string; label: string } | null;
  created_by?: { id: string; name: string } | null;
  decided_by?: { id: string; name: string } | null;
}

export interface Rider {
  id: string;
  vendor_id: string;
  name: string;
  phone: string;
  plate: string | null;
  is_active: boolean;
  orders_count?: number;
  created_at: string | null;
  updated_at: string | null;
}

// ── Buying ────────────────────────────────────────────────────────────────────

export interface CartLineInput {
  variant_id: string;
  quantity: string;
}

export interface ShopChoice {
  fulfilment?: Fulfilment | null;
  payment_method?: MarketplacePaymentMethod | null;
}

export interface QuoteLine {
  variant_id: string;
  product_id: string;
  product_name: string;
  product_slug: string;
  variant_label: string;
  photo_url: string | null;
  unit: { name: string; plural: string; allows_decimals: boolean };
  quantity: string;
  unit_price: number;
  regular_unit_price: number;
  line_total: number;
  available: string | null;
  problem: string | null;
}

export interface QuoteShop {
  shop: { id: string; name: string; slug: string; phone: string; primary: string };
  location: { id: string; name: string; address: string; area: string; opening_hours: string | null } | null;
  items: QuoteLine[];
  delivery: { available: boolean; fee: number | null; usual_time: string | null; reason: string | null };
  collect: { available: boolean; reason: string | null };
  fulfilment: Fulfilment | null;
  payment_methods: { method: MarketplacePaymentMethod; available: boolean; reason: string | null }[];
  payment_method: MarketplacePaymentMethod;
  items_total: number;
  delivery_fee: number;
  total: number;
  problems: string[];
}

/** POST public/checkout/quote. */
export interface Quote {
  area: { id: string; name: string } | null;
  shops: QuoteShop[];
  missing: string[];
  items_total: number;
  delivery_total: number;
  total: number;
  /** What is paid online now, the wallets on, and whether no money moves (PAYMENT_DRIVER=sandbox). */
  pay_online: { total: number; gateways: Gateway[]; sandbox: boolean };
  can_place: boolean;
}

export interface BuyerAddress {
  id: string;
  delivery_area_id: string;
  area: string;
  street: string | null;
  directions: string | null;
}

/** GET public/buyer, and the buyer in a confirmed code's answer. */
export interface BuyerProfile {
  phone: string;
  name: string | null;
  email: string | null;
  addresses: BuyerAddress[];
}

export interface PhoneCode {
  token: string;
  sent_to: string;
  expires_at: string;
}

export interface OrderItem {
  id: string;
  product_id: string;
  product_variant_id: string;
  product_name: string;
  product_slug?: string;
  photo_url?: string | null;
  variant_label: string | null;
  quantity: string;
  unit_name: string;
  unit_plural: string;
  unit_price: number;
  regular_unit_price: number;
  line_total: number;
}

/** One shop's part of an order, as the buyer sees it (OrderResource). */
export interface OrderPart {
  sequence: number;
  reference: string;
  shop: { name: string; slug: string; phone: string; primary: string };
  status: ShopOrderStatus;
  fulfilment: Fulfilment;
  payment_method: PaymentMethod;
  paid_at: string | null;
  /** Owed back to the buyer: a part paid online that was cancelled or came back. */
  refund_due: number;
  refunded_at: string | null;
  delivery_fee: number;
  usual_time: string | null;
  items_total: number;
  total: number;
  confirm_by: string | null;
  can_cancel: boolean;
  rider: { name: string; phone: string } | null;
  collect_from: { name: string; address: string; area: string; opening_hours: string | null; phone: string | null } | null;
  items: OrderItem[];
  steps: { status: ShopOrderStatus; reason: string | null; at: string }[];
}

/** An order as its buyer sees it. `street`, `directions` and `note` are absent when tracked by phone and number. */
export interface BuyerOrder {
  number: string;
  status: OrderSummary;
  buyer_name: string;
  buyer_phone: string;
  delivery_area_name: string | null;
  street?: string | null;
  directions?: string | null;
  note?: string | null;
  items_total: number;
  delivery_total: number;
  total: number;
  /** The parts still awaiting payment, together. */
  to_pay_online: number;
  /** The latest online payment, for the waiting screen. */
  payment?: BuyerPayment | null;
  /** When unpaid parts are cancelled. */
  /** The wallets a payment may go through now; empty when nothing is left to pay online. */
  pay_gateways: Gateway[];
  pay_by: string | null;
  created_at: string;
  parts: OrderPart[];
}

export interface BuyerPayment {
  id: string;
  status: PaymentStatus;
  gateway: Gateway;
  method: PaymentMethod;
  amount: number;
  failure_reason: string | null;
  is_sandbox: boolean;
  phone: string | null;
  /** Card: MarzPay's card page, while the payment is Pending. */
  redirect_url: string | null;
  created_at: string;
}

// ── The dashboard ─────────────────────────────────────────────────────────────

/** ShopOrderResource. */
export interface ShopOrder {
  id: string;
  reference: string;
  order_number: string;
  sequence: number;
  status: ShopOrderStatus;
  next: ShopOrderStatus[];
  fulfilment: Fulfilment;
  payment_method: PaymentMethod;
  paid_at: string | null;
  refund_due: number;
  refunded_at: string | null;
  refund_reference: string | null;
  refunded_by?: string | null;
  payment: { gateway: Gateway; method: PaymentMethod; phone: string | null; provider_reference: string | null } | null;
  delivery_fee: number;
  usual_time: string | null;
  items_total: number;
  total: number;
  items_count?: number;
  confirm_by: string | null;
  reminded_at: string | null;
  rider: { id: string | null; name: string; phone: string } | null;
  shop?: { id: string; name: string; slug: string; vendor_id: string; phone: string | null };
  location?: { id: string; name: string; address: string; area: string };
  /** A walk-in may leave no phone (D49). */
  buyer: { name: string; phone: string | null; email: string | null };
  channel: OrderChannel;
  /** When a sale the shop recorded on the phone happened (the phone's time). */
  recorded_at: string | null;
  delivery: { area: string | null; street: string | null; directions: string | null; latitude: string | null; longitude: string | null } | null;
  note: string | null;
  items?: OrderItem[];
  changes?: { id: string; from: ShopOrderStatus | null; to: ShopOrderStatus; actor: OrderActor; by: string | null; reason: string | null; at: string }[];
  /** When the shop got it: at once for pay on delivery, once paid for a part paid online. */
  placed_at: string | null;
  created_at: string;
  updated_at: string;
}

/** A product the shop can sell, to record a sale (kheengz-laravel SaleProductResource; the phone app keeps the same). */
export interface SaleVariant {
  id: string;
  label: string;
  price: number;
  price_breaks: { min_quantity: string; unit_price: number }[];
  unit: { name: string; plural: string; allows_decimals: boolean };
  track_stock: boolean;
  /** Available now (null when stock is not counted); Kheengz checks again when the sale is recorded. */
  free: string | null;
  sku: string | null;
}

export interface SaleProduct {
  id: string;
  shop_id: string;
  name: string;
  photo_url: string | null;
  variants: SaleVariant[];
}

/** The ways a sale the shop records is paid (D49). */
export type RecordedPayment = Extract<PaymentMethod, "Pay on delivery" | "Cash" | "Mobile Money to the shop">;

/** A sale the shop records itself: a walk-in, a phone call or WhatsApp (POST shops/{shop}/recorded-orders). */
export interface RecordedSalePayload {
  id: string;
  channel: Exclude<OrderChannel, "Marketplace">;
  name?: string | null;
  phone?: string | null;
  fulfilment?: Fulfilment | null;
  payment_method: RecordedPayment;
  delivery_fee?: number | null;
  street?: string | null;
  directions?: string | null;
  note?: string | null;
  lines: { variant_id: string; quantity: string; unit_price?: number | null }[];
}