/**
 * Addresses on the storefront. Inside the app a shop lives at `/shop/<shop>/...` (until 14 Dec 2026 `/s/<shop>/...`,
 * which proxy.ts now redirects), which works on the marketplace and on the shop's own address alike (proxy.ts passes
 * `/shop/<shop>/...` through on `<shop>.SHOPS_DOMAIN` and rewrites the
 * short form `/p/...` there). What is shared and given to search engines is the short form on the shop's own
 * address: `https://homenest.kheengz.com/p/round-basin`.
 */

const SHOPS_DOMAIN = process.env.NEXT_PUBLIC_SHOPS_DOMAIN || "kheengz.com";
const SITE = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");

export const shopPath = (shop: string, path = "") => `/shop/${shop}${path}`;
export const productPath = (shop: string, product: string) => shopPath(shop, `/p/${product}`);
export const sectionPath = (shop: string, section: string) => shopPath(shop, `/c/${section}`);
export const categoryPath = (category: string) => `/c/${category}`;

/** The shop's own address, for sharing and canonical links; on a local machine, the marketplace's `/shop/` form. */
export function shopUrl(shop: string, path = ""): string {
  if (SITE.includes("localhost") || SITE.includes("127.0.0.1")) return `${SITE}${shopPath(shop, path)}`;
  return `https://${shop}.${SHOPS_DOMAIN}${path}`;
}

export const SHOPS_HOST_SUFFIX = `.${SHOPS_DOMAIN}`;

/** `wa.me` link to a shop's phone (digits with the country code, no "+"), with a message ready to send. */
export function whatsAppUrl(phone: string, text?: string): string {
  return `https://wa.me/${phone.replace(/\D/g, "")}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}
