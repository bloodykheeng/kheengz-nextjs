import type { Metadata } from "next";
import { Suspense } from "react";
import { DetailsCardSkeleton, PageHeaderSkeleton } from "@/components/dashboard/RecordSkeleton";
import ShopLook from "./ShopLook";

export const metadata: Metadata = { title: "Look and homepage" };

export default function Page() {
  return (
    <div className="p-4 sm:p-6">
      {/* It reads the address (useParams): in its own boundary, so the shell is prerendered. */}
      <Suspense fallback={<LookSkeleton />}>
        <ShopLook />
      </Suspense>
    </div>
  );
}

function LookSkeleton() {
  return (
    <div className="space-y-6">
      <PageHeaderSkeleton buttons={1} />
      <DetailsCardSkeleton rows={6} />
      <DetailsCardSkeleton rows={5} />
    </div>
  );
}
