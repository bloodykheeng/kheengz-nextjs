import { cacheLife, cacheTag } from "next/cache";
import type { CardPage, CategoryLink, CategoryPage, MarketHome, StoreProduct, StoreShop } from "@/services/types/storefront";

/**
 * The storefront's reads, on the Next server (docs/storefront.md). Each is cached by its arguments (`"use cache"`)
 * and tagged, so the API refreshes exactly what changed the moment a vendor saves (app/api/revalidate, sent by the
 * API's RefreshStorefront job); the timed refresh below is only the fallback for a call that never arrived.
 *
 * Tags: `storefront` on every read (a category or unit changed), `shop:<slug>` on a shop's reads, `market` on the
 * marketplace's (home, categories, search: any shop's product can show there).
 *
 * `null` is the API's 404: a shop not selling, a product not on sale, an unknown address (all the same to a
 * visitor). Any other failure throws, for the route's error boundary.
 */

const API = (process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000/api").replace(/\/$/, "");

type Query = Record<string, string | number | undefined>;

/**
 * Shops, products, categories and search. A browser keeps a page 30 seconds before asking again; the server rebuilds
 * it at the latest every 15 minutes if no refresh came, and drops it after a day unvisited.
 */
function storefrontLife() {
  cacheLife({ stale: 30, revalidate: 900, expire: 86400 });
}

/**
 * The marketplace's front page and category list: part of the prerendered App Shell, which only takes entries a
 * browser may keep 5 minutes or more (cacheLife docs, "Prerendering behavior").
 */
function marketShellLife() {
  cacheLife({ stale: 300, revalidate: 900, expire: 86400 });
}

/**
 * The address `generateStaticParams` returns when there is nothing to prerender yet (a new installation): Next needs
 * one, and it renders as not found without asking the API (Next's "empty generateStaticParams" guide).
 */
export const PLACEHOLDER = "__placeholder__";

async function read<T>(path: string, query: Query = {}): Promise<T | null> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  const qs = params.toString();
  const response = await fetch(`${API}/v1/public/${path}${qs ? `?${qs}` : ""}`, { headers: { Accept: "application/json" } });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Storefront read ${path} failed with ${response.status}.`);
  return (await response.json()) as T;
}

export interface ListQuery {
  sort?: string;
  page?: number;
  q?: string;
}

export async function getShop(slug: string): Promise<StoreShop | null> {
  "use cache";
  storefrontLife();
  cacheTag("storefront", `shop:${slug}`);
  if (slug === PLACEHOLDER) return null;
  return (await read<{ data: StoreShop }>(`shops/${encodeURIComponent(slug)}`))?.data ?? null;
}

export async function getShopProducts(slug: string, query: ListQuery & { section?: string }): Promise<(CardPage & { section: { name: string; slug: string; photo_url: string | null } | null }) | null> {
  "use cache";
  storefrontLife();
  cacheTag("storefront", `shop:${slug}`);
  return read(`shops/${encodeURIComponent(slug)}/products`, { ...query });
}

export async function getProduct(slug: string, productSlug: string): Promise<StoreProduct | null> {
  "use cache";
  storefrontLife();
  cacheTag("storefront", `shop:${slug}`);
  if (slug === PLACEHOLDER) return null;
  return (await read<{ data: StoreProduct }>(`shops/${encodeURIComponent(slug)}/products/${encodeURIComponent(productSlug)}`))?.data ?? null;
}

/**
 * The shops whose pages are built ahead (the marketplace's own), the rest at their first visit; one placeholder when
 * there are none, as Next needs one set. For a shop's pages that take nothing else from the address: its buying pages
 * (cart, checkout, orders, track), whose title comes from the shop.
 */
export async function shopStaticParams(): Promise<{ shop: string }[]> {
  const shops = (await getMarketHome()).shops.map((s) => ({ shop: s.slug }));
  return shops.length > 0 ? shops : [{ shop: PLACEHOLDER }];
}

/**
 * The marketplace's front page. Built into the prerendered shell, so it must not fail the build when the API is
 * away: it then shows empty rows and fills in on the next refresh.
 */
export async function getMarketHome(): Promise<MarketHome> {
  "use cache";
  marketShellLife();
  cacheTag("storefront", "market");
  try {
    return (await read<{ data: MarketHome }>("home"))?.data ?? { categories: [], new_in: [], shops: [] };
  } catch {
    return { categories: [], new_in: [], shops: [] };
  }
}

export async function getTopCategories(): Promise<CategoryLink[]> {
  "use cache";
  marketShellLife();
  cacheTag("storefront", "market");
  try {
    return (await read<{ data: CategoryLink[] }>("categories"))?.data ?? [];
  } catch {
    return [];
  }
}

/** `filters` is the address's `filter[<attribute id>]` values, as `<attribute id>=<option ids>` pairs. */
export async function getCategoryPage(slug: string, query: ListQuery, filters: Record<string, string>): Promise<CategoryPage | null> {
  "use cache";
  storefrontLife();
  cacheTag("storefront", "market");
  const filterQuery = Object.fromEntries(Object.entries(filters).map(([id, value]) => [`filter[${id}]`, value]));
  return read(`categories/${encodeURIComponent(slug)}/products`, { ...query, ...filterQuery });
}

export async function searchProducts(query: ListQuery): Promise<CardPage> {
  "use cache";
  storefrontLife();
  cacheTag("storefront", "market");
  const empty = { data: [], meta: { total: 0, per_page: 24, current_page: 1, last_page: 1 } };
  if (!query.q || query.q.trim().length < 2) return empty;
  return (await read<CardPage>("search", { ...query })) ?? empty;
}
