import type { Metadata } from "next";
import { Suspense } from "react";
import { ListPageSkeleton } from "@/components/dashboard/RecordSkeleton";
import DeliveryAreas from "./DeliveryAreas";

export const metadata: Metadata = { title: "Delivery areas" };

export default function Page() {
  return (
    <div className="p-4 sm:p-6">
      <Suspense fallback={<ListPageSkeleton padded={false} />}>
        <DeliveryAreas />
      </Suspense>
    </div>
  );
}
