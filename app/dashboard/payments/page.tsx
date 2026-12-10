import type { Metadata } from "next";
import { Suspense } from "react";
import { ListPageSkeleton } from "@/components/dashboard/RecordSkeleton";
import PaymentsList from "./PaymentsList";

export const metadata: Metadata = { title: "Payments" };

export default function Page() {
  return (
    <div className="p-4 sm:p-6">
      {/* It reads the address: in its own boundary, so the shell is prerendered. */}
      <Suspense fallback={<ListPageSkeleton padded={false} />}>
        <PaymentsList />
      </Suspense>
    </div>
  );
}
