/**
 * Orders, as kheengz-laravel serves them (docs/orders.md; workspace D7, D33, D34, D40). The enums mirror app/Enums.
 */

/** App\Enums\ShopOrderStatus. */
export type ShopOrderStatus =
  | "Placed"
  | "Confirmed"
  | "Packed"
  | "Out for delivery"
  | "Ready for collection"
  | "Delivered"
  | "Collected"
  | "Cancelled"
  | "Returned";

export const OPEN_STATUSES: ShopOrderStatus[] = ["Placed", "Confirmed", "Packed", "Out for delivery", "Ready for collection"];

/** App\Enums\Fulfilment. */
export type Fulfilment = "Delivery" | "Collect";

/** App\Enums\PaymentMethod. Online methods arrive with step 6. */
export type PaymentMethod = "Pay on delivery" | "Mobile Money" | "Card";

/** App\Enums\OrderActor. */
export type OrderActor = "Buyer" | "Shop" | "Kheengz" | "Automatic";

/** Order::summary(). */
export type OrderSummary = "In progress" | "Completed" | "Cancelled" | "Closed";

// ── Delivery areas ────────────────────────────────────────────────────────────

/** GET public/delivery-areas: active regions and their active areas. */
export interface AreaRegion {
  id: string;
  name: string;
  areas: { id: string; name: string }[];
}

/** GET delivery-areas (dashboard): every region and area, with how many shops deliver there. */
export interface DeliveryArea {
  id: string;
  parent_id: string | null;
  name: string;
  sort_order: number;
  is_active: boolean;
  shops_count: number | null;
  updated_at: string | null;
  areas?: DeliveryArea[];
}

/** GET/PUT shops/{shop}/delivery. */
export interface ShopDeliveryArea {
  delivery_area_id: string;
  name?: string;
  region?: string | null;
  fee: number;
  usual_time: string;
  allows_pay_on_delivery: boolean;
  pay_on_delivery_up_to: number | null;
}

export interface ShopDelivery {
  allows_pickup: boolean;
  areas: ShopDeliveryArea[];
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
  payment_method?: PaymentMethod | null;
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
  payment_methods: { method: PaymentMethod; available: boolean; reason: string | null }[];
  payment_method: PaymentMethod;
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
  created_at: string;
  parts: OrderPart[];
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
  buyer: { name: string; phone: string; email: string | null };
  delivery: { area: string | null; street: string | null; directions: string | null; latitude: string | null; longitude: string | null } | null;
  note: string | null;
  items?: OrderItem[];
  changes?: { id: string; from: ShopOrderStatus | null; to: ShopOrderStatus; actor: OrderActor; by: string | null; reason: string | null; at: string }[];
  created_at: string;
  updated_at: string;
}
