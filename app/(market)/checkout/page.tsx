import type { Metadata } from "next";
import { Suspense } from "react";
import Checkout from "./Checkout";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

/** One page: phone, where to, each shop's delivery and payment, name, place (docs/orders.md). */
export default function Page() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6">
      <h1 className="shop-heading text-2xl font-bold">Checkout</h1>
      {/* It reads ?buy= (Buy now): in its own boundary, so the shell is prerendered. */}
      <Suspense fallback={<div className="mt-6 h-64 animate-pulse rounded-(--shop-radius) bg-black/5" aria-busy="true" />}>
        <Checkout />
      </Suspense>
    </div>
  );
}
