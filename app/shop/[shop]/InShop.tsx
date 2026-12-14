import type { ReactNode } from "react";
import { shopStaticParams } from "@/lib/storefront/data";

export type ShopParams = { params: Promise<{ shop: string }> };

/**
 * A shop's buying page (cart, checkout, orders, an order, track) waits for the shop, as its frame and title do.
 *
 * These pages hold nothing of the shop themselves: the frame gives the scope (lib/storefront/scope.tsx) and the
 * layout's `generateMetadata` gives the title ("Your cart | Home Nest"). With nothing in the body reading the address,
 * Next would serve the body at once and report the title as "URL data in generateMetadata()" blocking the route.
 * Waiting here, inside the page's `<Suspense>`, puts the body in the same stage as the title; each shop's page is
 * built ahead (`generateStaticParams`) and kept static (`ensureStatic`), like the shop's homepage.
 */
export default async function InShop({ params, children }: ShopParams & { children: ReactNode }) {
  await params;
  return children;
}

export const shopBuyingParams = shopStaticParams;
