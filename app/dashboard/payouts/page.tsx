import type { Metadata } from "next";
import { Suspense } from "react";
import { ListPageSkeleton } from "@/components/dashboard/RecordSkeleton";
import PayoutsList from "./PayoutsList";

export const metadata: Metadata = { title: "Payouts" };

export default function Page() {
  return (
    <div className="p-4 sm:p-6">
      {/* It reads the address: in its own boundary, so the shell is prerendered. */}
      <Suspense fallback={<ListPageSkeleton padded={false} />}>
        <PayoutsList />
      </Suspense>
    </div>
  );
}
