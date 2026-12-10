import type { Metadata } from "next";
import { Suspense } from "react";
import { ListPageSkeleton } from "@/components/dashboard/RecordSkeleton";
import PlaceRequestsList from "./PlaceRequestsList";

export const metadata: Metadata = { title: "Place requests" };

export default function Page() {
  return (
    <div className="p-4 sm:p-6">
      <Suspense fallback={<ListPageSkeleton padded={false} />}>
        <PlaceRequestsList />
      </Suspense>
    </div>
  );
}
