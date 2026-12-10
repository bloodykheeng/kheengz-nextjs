import type { Metadata } from "next";
import { Suspense } from "react";
import { ListPageSkeleton } from "@/components/dashboard/RecordSkeleton";
import ShopDeliveryEditor from "./ShopDeliveryEditor";

export const metadata: Metadata = { title: "Delivery" };

export default function Page() {
  return (
    <div className="p-4 sm:p-6">
      {/* It reads the address (useParams): in its own boundary, so the shell is prerendered. */}
      <Suspense fallback={<ListPageSkeleton padded={false} />}>
        <ShopDeliveryEditor />
      </Suspense>
    </div>
  );
}
