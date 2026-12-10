import type { Metadata } from "next";
import { Suspense } from "react";
import TrackOrder from "./TrackOrder";

export const metadata: Metadata = { title: "Track an order", description: "Where is my order? Enter your phone number and order number." };

export default function Page() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6">
      <h1 className="shop-heading text-2xl font-bold">Track an order</h1>
      {/* It reads ?order= (the SMS link): in its own boundary, so the shell is prerendered. */}
      <Suspense fallback={<div className="mt-6 h-40 animate-pulse rounded-(--shop-radius) bg-black/5" aria-busy="true" />}>
        <TrackOrder />
      </Suspense>
    </div>
  );
}
