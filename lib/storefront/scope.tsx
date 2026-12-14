"use client";

import { createContext, useContext, type ReactNode } from "react";
import { shopPath } from "@/lib/storefront/links";
import type { CartLine } from "@/lib/storefront/cart";

/**
 * Where a buyer is shopping: inside one shop (its frame, at `/shop/<shop>/...` or `<shop>.kheengz.com/...`) or on the
 * whole marketplace. Inside a shop, buying never leaves it by accident: the cart, checkout, My orders, an order and
 * Track open in the shop's frame, its cart is its own lines, and "Start shopping" goes back to the shop. Leaving is a
 * labelled link to Kheengz (docs/storefront.md, "Staying in a shop").
 */
export interface StoreScope {
  shop: { slug: string; name: string } | null;
}

const Scope = createContext<StoreScope>({ shop: null });

/** Given by ShopFrame around a shop's pages; the marketplace has none, so the scope is the whole of Kheengz. */
export function ShopScopeProvider({ shop, children }: { shop: { slug: string; name: string }; children: ReactNode }) {
  return <Scope.Provider value={{ shop }}>{children}</Scope.Provider>;
}

export function useStoreScope(): StoreScope {
  return useContext(Scope);
}

/** A buying page's address in the current scope: `/cart` on the marketplace, `/shop/homenest/cart` in Home Nest. */
export function useStoreHref(): (path: string) => string {
  const { shop } = useStoreScope();
  return (path: string) => (shop ? shopPath(shop.slug, path === "/" ? "" : path) : path);
}

/** The cart lines this scope checks out: one shop's inside it, every line on the marketplace. */
export function inScope(lines: CartLine[], scope: StoreScope): CartLine[] {
  return scope.shop ? lines.filter((l) => l.shop_slug === scope.shop!.slug) : lines;
}
