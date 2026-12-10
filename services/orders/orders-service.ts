import axiosAPI from "../axiosApi";
import { cleanParams } from "../types/api";
import type { Paginated } from "../types/kheengz";
import type { DeliveryArea, Rider, ShopDelivery, ShopOrder, ShopOrderStatus } from "../types/orders";

/**
 * Orders in the dashboard: shop orders and moving them on, riders, a shop's delivery, the Admin's delivery areas.
 * One function per endpoint of kheengz-laravel routes/api.php (docs/orders.md).
 */

type Params = Record<string, string | number | boolean | undefined | null>;
type Saved<T> = { message: string; data: T };
type Done = { message: string };

// ── Shop orders ───────────────────────────────────────────────────────────────

export async function getShopOrders(params: Params = {}) {
  const { data } = await axiosAPI.get<Paginated<ShopOrder> & { waiting: number }>("/v1/shop-orders", { params: cleanParams(params) });
  return data;
}

export async function getShopOrder(id: string) {
  const { data } = await axiosAPI.get<{ data: ShopOrder }>(`/v1/shop-orders/${id}`);
  return data.data;
}

export interface MovePayload {
  status: ShopOrderStatus;
  reason?: string | null;
  rider_id?: string | null;
  rider_name?: string | null;
  rider_phone?: string | null;
  rider_plate?: string | null;
}

export async function moveShopOrder(id: string, payload: MovePayload) {
  const { data } = await axiosAPI.post<Saved<ShopOrder>>(`/v1/shop-orders/${id}/status`, payload);
  return data;
}

// ── Riders ────────────────────────────────────────────────────────────────────

export async function getRiders(vendorId: string, params: Params = {}) {
  const { data } = await axiosAPI.get<Paginated<Rider>>(`/v1/vendors/${vendorId}/riders`, { params: cleanParams(params) });
  return data;
}

export type RiderPayload = { name: string; phone: string; plate?: string | null; is_active?: boolean };

export async function createRider(vendorId: string, payload: RiderPayload) {
  const { data } = await axiosAPI.post<Saved<Rider>>(`/v1/vendors/${vendorId}/riders`, payload);
  return data;
}

export async function updateRider(id: string, payload: Partial<RiderPayload>) {
  const { data } = await axiosAPI.put<Saved<Rider>>(`/v1/riders/${id}`, payload);
  return data;
}

export async function deleteRider(id: string) {
  const { data } = await axiosAPI.delete<Done>(`/v1/riders/${id}`);
  return data;
}

// ── A shop's delivery ─────────────────────────────────────────────────────────

export async function getShopDelivery(shopId: string) {
  const { data } = await axiosAPI.get<{ data: ShopDelivery }>(`/v1/shops/${shopId}/delivery`);
  return data.data;
}

export async function saveShopDelivery(shopId: string, payload: ShopDelivery) {
  const { data } = await axiosAPI.put<Saved<ShopDelivery>>(`/v1/shops/${shopId}/delivery`, payload);
  return data;
}

// ── Delivery areas (the Admin's list) ─────────────────────────────────────────

/** Every region with its areas, in order. Read whole: the list is short. */
export async function getDeliveryAreas() {
  const { data } = await axiosAPI.get<{ data: DeliveryArea[] }>("/v1/delivery-areas");
  return data.data;
}

export type DeliveryAreaPayload = { name: string; parent_id?: string | null; is_active?: boolean };

export async function createDeliveryArea(payload: DeliveryAreaPayload) {
  const { data } = await axiosAPI.post<Saved<DeliveryArea>>("/v1/delivery-areas", payload);
  return data;
}

export async function updateDeliveryArea(id: string, payload: Partial<Omit<DeliveryAreaPayload, "parent_id">>) {
  const { data } = await axiosAPI.put<Saved<DeliveryArea>>(`/v1/delivery-areas/${id}`, payload);
  return data;
}

export async function moveDeliveryArea(id: string, direction: "up" | "down") {
  const { data } = await axiosAPI.post<Done>(`/v1/delivery-areas/${id}/move`, { direction });
  return data;
}

export async function deleteDeliveryArea(id: string) {
  const { data } = await axiosAPI.delete<Done>(`/v1/delivery-areas/${id}`);
  return data;
}
