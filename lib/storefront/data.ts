import { cacheLife, cacheTag } from "next/cache";
import type { CardPage, CategoryLink, CategoryPage, MarketHome, StoreProduct, StoreShop } from "@/services/types/storefront";

/**
 * The storefront's reads, on the Next server (docs/storefront.md). Each is cached by its arguments for a
 * minute (`"use cache"`), so a shop's page is served from the cache and rebuilt in the background, and the API sees
 * a fraction of the visits. A browser keeps a shop or product page 30 seconds before asking again, so stock is never
 * far behind; checkout (step 5) checks stock again on the API.
 *
 * `null` is the API's 404: a shop not selling, a product not on sale, an unknown address (all the same to a
 * visitor). Any other failure throws, for the route's error boundary.
 */

const API = (process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000/api").replace(/\/$/, "");

type Query = Record<string, string | number | undefined>;

/** Shops and products: rebuilt each minute, kept by a browser 30 seconds (read behind <Suspense>, outside the shell). */
function storefrontLife() {
  cacheLife({ stale: 30, revalidate: 60, expire: 3600 });
}

/**
 * The marketplace's front page and category list: part of the prerendered App Shell, which only takes entries a
 * browser may keep 5 minutes or more (cacheLife docs, "Prerendering behavior"); still rebuilt each minute.
 */
function marketShellLife() {
  cacheLife("minutes");
}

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
  cacheTag(`shop:${slug}`);
  return (await read<{ data: StoreShop }>(`shops/${encodeURIComponent(slug)}`))?.data ?? null;
}

export async function getShopProducts(slug: string, query: ListQuery & { section?: string }): Promise<(CardPage & { section: { name: string; slug: string; photo_url: string | null } | null }) | null> {
  "use cache";
  storefrontLife();
  cacheTag(`shop:${slug}`);
  return read(`shops/${encodeURIComponent(slug)}/products`, { ...query });
}

export async function getProduct(slug: string, productSlug: string): Promise<StoreProduct | null> {
  "use cache";
  storefrontLife();
  cacheTag(`shop:${slug}`);
  return (await read<{ data: StoreProduct }>(`shops/${encodeURIComponent(slug)}/products/${encodeURIComponent(productSlug)}`))?.data ?? null;
}

/**
 * The marketplace's front page. Built into the prerendered shell, so it must not fail the build when the API is
 * away: it then shows empty rows and fills in on the next rebuild, a minute later.
 */
export async function getMarketHome(): Promise<MarketHome> {
  "use cache";
  marketShellLife();
  cacheTag("market");
  try {
    return (await read<{ data: MarketHome }>("home"))?.data ?? { categories: [], new_in: [], shops: [] };
  } catch {
    return { categories: [], new_in: [], shops: [] };
  }
}

export async function getTopCategories(): Promise<CategoryLink[]> {
  "use cache";
  marketShellLife();
  cacheTag("market");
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
  cacheTag("market");
  const filterQuery = Object.fromEntries(Object.entries(filters).map(([id, value]) => [`filter[${id}]`, value]));
  return read(`categories/${encodeURIComponent(slug)}/products`, { ...query, ...filterQuery });
}

export async function searchProducts(query: ListQuery): Promise<CardPage> {
  "use cache";
  storefrontLife();
  cacheTag("market");
  const empty = { data: [], meta: { total: 0, per_page: 24, current_page: 1, last_page: 1 } };
  if (!query.q || query.q.trim().length < 2) return empty;
  return (await read<CardPage>("search", { ...query })) ?? empty;
}
