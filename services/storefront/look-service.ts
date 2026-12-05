import axiosAPI from "../axiosApi";
import type { CornerStyle, FontPair, HomeProductSource, HomeSectionKind, ShopHomeSection, ShopLookPayload, StoreShop } from "../types/storefront";

/**
 * A shop's look and homepage blocks, for whoever runs it, and the vendor's preview (kheengz-laravel
 * ShopLookController, ShopHomeSectionController, StorefrontController::preview; docs/storefront.md).
 */

type Saved<T> = { message: string; data: T };
const MULTIPART = { headers: { "Content-Type": "multipart/form-data" } };

export async function getShopLook(shopId: string) {
  const { data } = await axiosAPI.get<{ data: ShopLookPayload }>(`/v1/shops/${shopId}/look`);
  return data.data;
}

export interface LookChanges {
  brand_primary?: string | null;
  brand_accent?: string | null;
  font_pair?: FontPair | null;
  corner_style?: CornerStyle | null;
  tagline?: string | null;
  logo?: File | null;
  banner?: File | null;
  remove_logo?: boolean;
  remove_banner?: boolean;
}

/** Multipart (POST with `_method=PUT`) so a logo or banner can come with it. An empty colour goes back to the default. */
export async function updateShopLook(shopId: string, changes: LookChanges) {
  const form = new FormData();
  form.append("_method", "PUT");
  for (const [key, value] of Object.entries(changes)) {
    if (value === undefined) continue;
    if (value instanceof File) form.append(key, value);
    else if (typeof value === "boolean") form.append(key, value ? "1" : "0");
    else form.append(key, value ?? "");
  }
  const { data } = await axiosAPI.post<Saved<ShopLookPayload>>(`/v1/shops/${shopId}/look`, form, MULTIPART);
  return data;
}

export interface BlockChanges {
  kind?: HomeSectionKind;
  title?: string | null;
  body?: string | null;
  product_source?: HomeProductSource | null;
  shop_section_id?: string | null;
  ends_at?: string | null;
  is_active?: boolean;
  product_ids?: string[];
  items?: { question: string; answer: string }[];
  image?: File | null;
  remove_image?: boolean;
}

/** A field left out keeps its value on the API; arrays go as `name[0]`, `items[0][question]`. */
function blockForm(changes: BlockChanges, method?: "PUT") {
  const form = new FormData();
  if (method) form.append("_method", method);
  for (const [key, value] of Object.entries(changes)) {
    if (value === undefined) continue;
    if (value instanceof File) form.append(key, value);
    else if (typeof value === "boolean") form.append(key, value ? "1" : "0");
    else if (Array.isArray(value)) {
      // An emptied list must still arrive as "empty", not as "left out".
      if (value.length === 0) form.append(key, "");
      (value as (string | { question: string; answer: string })[]).forEach((entry, i) => {
        if (typeof entry === "string") form.append(`${key}[${i}]`, entry);
        else {
          form.append(`${key}[${i}][question]`, entry.question);
          form.append(`${key}[${i}][answer]`, entry.answer);
        }
      });
    } else form.append(key, value ?? "");
  }
  return form;
}

export async function createHomeSection(shopId: string, changes: BlockChanges & { kind: HomeSectionKind }) {
  const { data } = await axiosAPI.post<Saved<ShopHomeSection[]>>(`/v1/shops/${shopId}/home-sections`, blockForm(changes), MULTIPART);
  return data;
}

export async function updateHomeSection(shopId: string, id: string, changes: BlockChanges) {
  const { data } = await axiosAPI.post<Saved<ShopHomeSection[]>>(`/v1/shops/${shopId}/home-sections/${id}`, blockForm(changes, "PUT"), MULTIPART);
  return data;
}

export async function deleteHomeSection(shopId: string, id: string) {
  const { data } = await axiosAPI.delete<Saved<ShopHomeSection[]>>(`/v1/shops/${shopId}/home-sections/${id}`);
  return data;
}

export async function moveHomeSection(shopId: string, id: string, direction: "up" | "down") {
  const { data } = await axiosAPI.post<Saved<ShopHomeSection[]>>(`/v1/shops/${shopId}/home-sections/${id}/move`, { direction });
  return data;
}

/** The shop's page as buyers will see it, open or not yet. */
export async function getStorefrontPreview(shopId: string) {
  const { data } = await axiosAPI.get<{ data: StoreShop }>(`/v1/shops/${shopId}/storefront`);
  return data.data;
}
