import type { Metadata } from "next";
import { Suspense } from "react";
import OrderPage from "./OrderPage";

export const metadata: Metadata = { title: "Your order", robots: { index: false } };

/** One order, for the buyer whose phone placed it (their browser's token). */
export default function Page() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6">
      {/* It reads the address: in its own boundary, so the shell is prerendered. */}
      <Suspense fallback={<div className="h-64 animate-pulse rounded-(--shop-radius) bg-black/5" aria-busy="true" />}>
        <OrderPage />
      </Suspense>
    </div>
  );
}
