"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Button } from "primereact/button";
import { useQuery } from "@tanstack/react-query";
import { EmptyState } from "@/components/dashboard/ui";
import { ListPageSkeleton } from "@/components/dashboard/RecordSkeleton";
import HomeBlocks from "@/components/storefront/HomeBlocks";
import ShopFrame from "@/components/storefront/ShopFrame";
import { useBreadcrumbTitle } from "@/contexts/BreadcrumbContext";
import { getStorefrontPreview } from "@/services/storefront/look-service";

/**
 * The shop's page as buyers will see it, from the same components and the same API code as the storefront, open
 * or not yet (StorefrontController::preview). Links are switched off: their pages open once the shop does.
 */
export default function ShopPreview() {
  const { id } = useParams<{ id: string }>();
  const preview = useQuery({ queryKey: ["storefront-preview", id], queryFn: () => getStorefrontPreview(id) });
  useBreadcrumbTitle(preview.data?.name);

  if (preview.isError && !preview.data) {
    return <EmptyState icon="pi-exclamation-circle" title="The preview did not load" body="Check your connection and try again." action={<Button label="Try again" icon="pi pi-refresh" outlined onClick={() => void preview.refetch()} />} />;
  }
  if (!preview.data) return <ListPageSkeleton padded={false} />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href={`/dashboard/shops/${id}/look`} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-(--brand-ink) hover:underline">
          <span className="pi pi-arrow-left text-xs" aria-hidden /> Back to look and homepage
        </Link>
        <p className="text-sm text-(--text-muted)">Open it on your phone too: most buyers shop from one.</p>
      </div>
      <div className="overflow-hidden rounded-2xl border border-(--border-color) bg-(--bg-page) p-2 sm:p-4">
        {/* inert: a preview is looked at, not used, so no link or button inside can be clicked or reached by Tab.
            The transform keeps the floating WhatsApp button inside the preview instead of over the dashboard. */}
        <div inert className="overflow-hidden rounded-xl shadow-sm [transform:translateZ(0)]">
          <ShopFrame shop={preview.data}>
            <HomeBlocks shop={preview.data} />
          </ShopFrame>
        </div>
      </div>
    </div>
  );
}
