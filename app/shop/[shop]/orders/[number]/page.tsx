import { Suspense } from "react";
import OrderPage from "@/app/(market)/orders/[number]/OrderPage";
import { PLACEHOLDER } from "@/lib/storefront/data";
import InShop, { shopBuyingParams } from "../../InShop";

export { metadata } from "@/app/(market)/orders/[number]/page";
export const ensureStatic = "navigation";

/** The shell holds no buyer data (the order is read in the browser with the buyer's token): one per shop ahead. */
export async function generateStaticParams() {
  return (await shopBuyingParams()).map(({ shop }) => ({ shop, number: PLACEHOLDER }));
}

type Props = { params: Promise<{ shop: string; number: string }> };

/** One order, opened from a shop (after checkout there, or its My orders), in the shop's frame. */
export default function Page({ params }: Props) {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6">
      <Suspense fallback={<div className="h-64 animate-pulse rounded-(--shop-radius) bg-black/5" aria-busy="true" />}>
        <InShop params={params}><OrderPage /></InShop>
      </Suspense>
    </div>
  );
}
