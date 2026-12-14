import { Suspense } from "react";
import MyOrders from "@/app/(market)/orders/MyOrders";
import InShop, { shopBuyingParams, type ShopParams } from "../InShop";

export { metadata } from "@/app/(market)/orders/page";
export const ensureStatic = "navigation";

export async function generateStaticParams() {
  return shopBuyingParams();
}

/** My orders inside a shop: the buyer's orders, in the shop's frame (lib/storefront/scope.tsx). */
export default function Page({ params }: ShopParams) {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6">
      <h1 className="shop-heading text-2xl font-bold">My orders</h1>
      <Suspense fallback={<div className="mt-6 h-40 animate-pulse rounded-(--shop-radius) bg-black/5" aria-busy="true" />}>
        <InShop params={params}><MyOrders /></InShop>
      </Suspense>
    </div>
  );
}
