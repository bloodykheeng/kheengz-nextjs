import { Suspense } from "react";
import TrackOrder from "@/app/(market)/track/TrackOrder";
import InShop, { shopBuyingParams, type ShopParams } from "../InShop";

export { metadata } from "@/app/(market)/track/page";
export const ensureStatic = "navigation";

export async function generateStaticParams() {
  return shopBuyingParams();
}

/** Tracking an order from a shop's footer, in the shop's frame. */
export default function Page({ params }: ShopParams) {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6">
      <h1 className="shop-heading text-2xl font-bold">Track an order</h1>
      <Suspense fallback={<div className="mt-6 h-40 animate-pulse rounded-(--shop-radius) bg-black/5" aria-busy="true" />}>
        <InShop params={params}><TrackOrder /></InShop>
      </Suspense>
    </div>
  );
}
