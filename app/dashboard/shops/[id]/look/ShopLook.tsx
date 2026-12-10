"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { EmptyState, PageHeader } from "@/components/dashboard/ui";
import BrandCard from "@/components/dashboard/look/BrandCard";
import HomeBlocksCard from "@/components/dashboard/look/HomeBlocksCard";
import { DetailsCardSkeleton, PageHeaderSkeleton } from "@/components/dashboard/RecordSkeleton";
import { useBreadcrumbTitle } from "@/contexts/BreadcrumbContext";
import { usePermissions } from "@/hooks/usePermissions";
import { shopPath } from "@/lib/storefront/links";
import { getShopLook } from "@/services/storefront/look-service";
import { getShop } from "@/services/vendors/vendors-service";

const CATALOGUE_CLOSED = new Set(["Rejected", "Closed"]);

/**
 * How a shop looks to buyers (D19, D38): its brand and its homepage blocks, with a preview of the page as buyers
 * will see it. Changed by whoever runs the shop while its catalogue may change; reviewers see it read only.
 */
export default function ShopLook() {
  const { id } = useParams<{ id: string }>();
  const { can } = usePermissions();
  const shop = useQuery({ queryKey: ["shop", id], queryFn: () => getShop(id) });
  const look = useQuery({ queryKey: ["shop-look", id], queryFn: () => getShopLook(id) });
  useBreadcrumbTitle(shop.data?.name);

  if ((shop.isError && !shop.data) || (look.isError && !look.data)) {
    return <EmptyState icon="pi-exclamation-circle" title="The shop's look did not load" body="Check your connection and try again." action={<Button label="Try again" icon="pi pi-refresh" outlined onClick={() => { void shop.refetch(); void look.refetch(); }} />} />;
  }
  if (!shop.data || !look.data) {
    return (
      <div className="space-y-6">
        <PageHeaderSkeleton buttons={1} />
        <DetailsCardSkeleton rows={6} />
      </div>
    );
  }

  const editable = can("run shops") && !can("view vendors") && !CATALOGUE_CLOSED.has(shop.data.status);
  const open = shop.data.status === "Active";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Look and homepage"
        back={{ href: `/dashboard/shops/${id}`, label: shop.data.name }}
        subtitle={<>How <strong>{shop.data.name}</strong> looks to buyers at {look.data.address}.</>}
        actions={
          <>
            <Link href={`/dashboard/shops/${id}/preview`} className="p-button p-button-outlined gap-2">
              <span className="pi pi-eye" aria-hidden /> Preview
            </Link>
            {open && (
              <a href={shopPath(shop.data.slug)} target="_blank" rel="noopener noreferrer" className="p-button p-button-text gap-2">
                <span className="pi pi-external-link" aria-hidden /> Open my shop
              </a>
            )}
          </>
        }
      />
      {!open && <p className="rounded-xl bg-(--accent-light) px-4 py-3 text-sm text-(--text-primary)">Buyers see your page once your shop is approved. Until then, Preview shows it as it will look.</p>}
      {/* Keyed on what is saved, so a fresh form follows a save. */}
      <BrandCard key={JSON.stringify(look.data.chosen) + (look.data.look.logo_url ?? "") + (look.data.look.banner_url ?? "")} shopId={id} payload={look.data} editable={editable} />
      <HomeBlocksCard shopId={id} payload={look.data} editable={editable} />
    </div>
  );
}
