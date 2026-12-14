import { Suspense } from "react";
import CartPage from "@/app/(market)/cart/CartPage";
import InShop, { shopBuyingParams, type ShopParams } from "../InShop";

export { metadata } from "@/app/(market)/cart/page";
export const ensureStatic = "navigation";

export async function generateStaticParams() {
  return shopBuyingParams();
}

/** The shop's own cart: its lines only, in its frame (lib/storefront/scope.tsx). */
export default function Page({ params }: ShopParams) {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6">
      <h1 className="shop-heading text-2xl font-bold">Your cart</h1>
      <Suspense fallback={<div className="mt-6 h-40 animate-pulse rounded-(--shop-radius) bg-black/5" aria-busy="true" />}>
        <InShop params={params}><CartPage /></InShop>
      </Suspense>
    </div>
  );
}
