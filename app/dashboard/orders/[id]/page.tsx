import type { Metadata } from "next";
import { Suspense } from "react";
import { ShopRecordSkeleton } from "@/components/dashboard/RecordSkeleton";
import OrderDetail from "./OrderDetail";

export const metadata: Metadata = { title: "Order" };

export default function Page() {
  return (
    <div className="p-4 sm:p-6">
      {/* It reads the address (useParams): in its own boundary, so the shell is prerendered. */}
      <Suspense fallback={<ShopRecordSkeleton />}>
        <OrderDetail />
      </Suspense>
    </div>
  );
}
