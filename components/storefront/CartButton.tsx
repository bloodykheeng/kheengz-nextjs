"use client";

import Link from "next/link";
import { useCart } from "@/lib/storefront/cart";
import { inScope, useStoreHref, useStoreScope } from "@/lib/storefront/scope";

/**
 * The cart in a storefront header, with how many lines it holds: inside a shop, that shop's cart and lines (the buyer
 * stays in the shop), on the marketplace the whole cart. The count appears once the browser has read it.
 */
export default function CartButton({ className = "" }: { className?: string }) {
  const scope = useStoreScope();
  const href = useStoreHref();
  const count = inScope(useCart(), scope).length;

  return (
    <Link href={href("/cart")} className={`relative inline-flex h-11 w-11 items-center justify-center rounded-(--shop-radius-control) text-black/70 hover:bg-black/5 ${className}`} aria-label={count ? `Cart, ${count} ${count === 1 ? "item" : "items"}` : "Cart"}>
      <span className="pi pi-shopping-cart text-lg" aria-hidden />
      {count > 0 && (
        <span className="absolute right-0.5 top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-(--shop-primary) px-1 text-[11px] font-bold text-(--shop-on-primary)" aria-hidden>{count}</span>
      )}
    </Link>
  );
}
