import { Suspense } from "react";
import Checkout from "@/app/(market)/checkout/Checkout";
import InShop, { shopBuyingParams, type ShopParams } from "../InShop";

export { metadata } from "@/app/(market)/checkout/page";
export const ensureStatic = "navigation";

export async function generateStaticParams() {
  return shopBuyingParams();
}

/** Checkout inside a shop: its cart lines (or Buy now); the order then opens in the shop (lib/storefront/scope.tsx). */
export default function Page({ params }: ShopParams) {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6">
      <h1 className="shop-heading text-2xl font-bold">Checkout</h1>
      <Suspense fallback={<div className="mt-6 h-64 animate-pulse rounded-(--shop-radius) bg-black/5" aria-busy="true" />}>
        <InShop params={params}><Checkout /></InShop>
      </Suspense>
    </div>
  );
}
