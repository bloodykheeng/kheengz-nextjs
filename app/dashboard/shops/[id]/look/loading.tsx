import { DetailsCardSkeleton, PageHeaderSkeleton } from "@/components/dashboard/RecordSkeleton";

/** Shown at once while this page's code and data arrive, in its shape: never a blank page (docs/dashboard-patterns.md §19). */
export default function Loading() {
  return (
    <div className="space-y-6 p-4 sm:p-6">
      <PageHeaderSkeleton buttons={1} />
      <DetailsCardSkeleton rows={6} />
      <DetailsCardSkeleton rows={5} />
    </div>
  );
}
