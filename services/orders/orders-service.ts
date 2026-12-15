import axiosAPI from "../axiosApi";
import { cleanParams } from "../types/api";
import type { Paginated } from "../types/kheengz";
import type { DeliveryArea, DeliveryAreaDetail, DeliveryAreaRequest, RecordedSalePayload, Rider, SaleProduct, ShopDelivery, ShopDeliveryArea, ShopOrder, ShopOrderStatus } from "../types/orders";

/**
 * Orders in the dashboard: shop orders and moving them on, riders, a shop's delivery terms, the Admin's places and place requests.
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

// ── A shop's delivery (D42) ───────────────────────────────────────────────────

export async function getShopDelivery(shopId: string) {
  const { data } = await axiosAPI.get<{ data: ShopDelivery }>(`/v1/shops/${shopId}/delivery`);
  return data.data;
}

/** Whether buyers may collect. */
export async function saveShopPickup(shopId: string, allowsPickup: boolean) {
  const { data } = await axiosAPI.put<Saved<ShopDelivery>>(`/v1/shops/${shopId}/delivery`, { allows_pickup: allowsPickup });
  return data;
}

/** The shop's terms, paged, by place name; `filter[search]` by place name. */
export async function getShopDeliveryAreas(shopId: string, params: Params = {}) {
  const { data } = await axiosAPI.get<Paginated<ShopDeliveryArea>>(`/v1/shops/${shopId}/delivery-areas`, { params: cleanParams(params) });
  return data;
}

export type TermsPayload = { delivers: boolean; fee?: number | null; usual_time?: string | null; allows_pay_on_delivery?: boolean; pay_on_delivery_up_to?: number | null };

export async function addShopDeliveryArea(shopId: string, payload: TermsPayload & { delivery_area_id: string }) {
  const { data } = await axiosAPI.post<Saved<ShopDeliveryArea>>(`/v1/shops/${shopId}/delivery-areas`, payload);
  return data;
}

export async function updateShopDeliveryArea(shopId: string, termsId: string, payload: TermsPayload) {
  const { data } = await axiosAPI.put<Saved<ShopDeliveryArea>>(`/v1/shops/${shopId}/delivery-areas/${termsId}`, payload);
  return data;
}

export async function removeShopDeliveryAreas(shopId: string, ids: string[]) {
  const { data } = await axiosAPI.delete<Done>(`/v1/shops/${shopId}/delivery-areas`, { data: { ids } });
  return data;
}

// ── Places (the Admin's list, D42) ────────────────────────────────────────────

/** One level (`parentId`, none for the countries) or a search through every level, paged, by name. */
export async function getDeliveryAreas(params: { parentId?: string | null; search?: string; active?: boolean; page?: number; perPage?: number } = {}) {
  const { data } = await axiosAPI.get<Paginated<DeliveryArea>>("/v1/delivery-areas", {
    params: cleanParams({
      "filter[parent_id]": params.parentId ?? undefined,
      "filter[search]": params.search || undefined,
      "filter[active]": params.active ? 1 : undefined,
      page: params.page ?? 1,
      per_page: params.perPage,
    }),
  });
  return data;
}

/** For a picker (InfiniteSelect): the countries with nothing typed, any place by name once typed. */
export function pickDeliveryAreas(params: { page: number; search: string; active?: boolean }) {
  return axiosAPI.get<Paginated<DeliveryArea>>("/v1/delivery-areas", {
    params: cleanParams({ "filter[search]": params.search || undefined, "filter[active]": params.active ? 1 : undefined, page: params.page, per_page: 20 }),
  });
}

export async function getDeliveryArea(id: string) {
  const { data } = await axiosAPI.get<DeliveryAreaDetail>(`/v1/delivery-areas/${id}`);
  return data;
}

export type DeliveryAreaPayload = { name: string; level: string; parent_id?: string | null; is_active?: boolean; latitude?: number | null; longitude?: number | null };

export async function createDeliveryArea(payload: DeliveryAreaPayload) {
  const { data } = await axiosAPI.post<Saved<DeliveryArea>>("/v1/delivery-areas", payload);
  return data;
}

export async function updateDeliveryArea(id: string, payload: Partial<Omit<DeliveryAreaPayload, "parent_id">>) {
  const { data } = await axiosAPI.put<Saved<DeliveryArea>>(`/v1/delivery-areas/${id}`, payload);
  return data;
}

export async function deleteDeliveryArea(id: string) {
  const { data } = await axiosAPI.delete<Done>(`/v1/delivery-areas/${id}`);
  return data;
}

// ── Place requests (D42) ──────────────────────────────────────────────────────

export async function getDeliveryAreaRequests(params: Params = {}) {
  const { data } = await axiosAPI.get<Paginated<DeliveryAreaRequest>>("/v1/delivery-area-requests", { params: cleanParams(params) });
  return data;
}

export async function requestDeliveryArea(shopId: string, payload: { name: string; parent_id: string; note: string | null }) {
  const { data } = await axiosAPI.post<Saved<DeliveryAreaRequest>>(`/v1/shops/${shopId}/delivery-area-requests`, payload);
  return data;
}

/** With an existing `delivery_area_id`, or a new place (`name`, `level`, `parent_id`). */
export async function addRequestedDeliveryArea(id: string, payload: { delivery_area_id?: string | null; name?: string | null; level?: string | null; parent_id?: string | null; answer?: string | null }) {
  const { data } = await axiosAPI.post<Saved<DeliveryAreaRequest>>(`/v1/delivery-area-requests/${id}/add`, payload);
  return data;
}

export async function declineDeliveryAreaRequest(id: string, answer: string) {
  const { data } = await axiosAPI.post<Saved<DeliveryAreaRequest>>(`/v1/delivery-area-requests/${id}/decline`, { answer });
  return data;
}

/** What a shop can sell, searched by name, SKU or barcode (Phase 1 step 7). */
export async function getSaleProducts(shopId: string, search: string, page = 1) {
  const { data } = await axiosAPI.get<Paginated<SaleProduct>>(`/v1/shops/${shopId}/sale-products`, { params: cleanParams({ search: search.trim() || undefined, page, per_page: 20 }) });
  return data;
}

/** A sale the shop records itself (D49); the id is made here, so sending twice records it once. */
export async function recordSale(shopId: string, payload: RecordedSalePayload) {
  const { data } = await axiosAPI.post<{ message: string; data: ShopOrder }>(`/v1/shops/${shopId}/recorded-orders`, payload);
  return data;
}