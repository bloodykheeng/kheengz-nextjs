import type { Metadata } from "next";
import { Suspense } from "react";
import { ListPageSkeleton } from "@/components/dashboard/RecordSkeleton";
import MoneyOverview from "./MoneyOverview";

export const metadata: Metadata = { title: "Money" };

export default function Page() {
  return (
    <div className="p-4 sm:p-6">
      {/* It reads the address: in its own boundary, so the shell is prerendered. */}
      <Suspense fallback={<ListPageSkeleton padded={false} />}>
        <MoneyOverview />
      </Suspense>
    </div>
  );
}
