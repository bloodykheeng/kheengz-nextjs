"use client";

import React, { useState } from "react";
import { useParams } from "next/navigation";
import { Button } from "primereact/button";
import { Checkbox } from "primereact/checkbox";
import { InputNumber } from "primereact/inputnumber";
import { InputText } from "primereact/inputtext";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import PageError from "@/components/common/PageError";
import { confirmAction } from "@/components/dashboard/ConfirmAction";
import { ListPageSkeleton } from "@/components/dashboard/RecordSkeleton";
import { Card, PageHeader, SwitchRow } from "@/components/dashboard/ui";
import { useBreadcrumbTitle } from "@/contexts/BreadcrumbContext";
import { usePrimeReactToast } from "@/contexts/PrimeReactToastContext";
import { usePermissions } from "@/hooks/usePermissions";
import { getDeliveryAreas, getShopDelivery, saveShopDelivery } from "@/services/orders/orders-service";
import { getShop } from "@/services/vendors/vendors-service";
import type { DeliveryArea, ShopDelivery, ShopDeliveryArea } from "@/services/types/orders";

const CATALOGUE_CLOSED = new Set(["Rejected", "Closed"]);
type Terms = Omit<ShopDeliveryArea, "delivery_area_id" | "name" | "region">;
const DEFAULT_TERMS: Terms = { fee: 5000, usual_time: "Same day", allows_pay_on_delivery: true, pay_on_delivery_up_to: null };

/**
 * How a shop gets orders to buyers (docs/orders.md): whether buyers may collect, and, region by region, the areas it
 * delivers to with the fee, the usual time and whether the buyer may pay the rider (up to a limit). Areas come from
 * Kheengz's one list; a shop ticks the ones it serves. Saved whole.
 */
export default function ShopDeliveryEditor() {
  const { id } = useParams<{ id: string }>();
  const shop = useQuery({ queryKey: ["shop", id], queryFn: () => getShop(id) });
  useBreadcrumbTitle(shop.data?.name);
  const delivery = useQuery({ queryKey: ["shop-delivery", id], queryFn: () => getShopDelivery(id) });
  const areas = useQuery({ queryKey: ["delivery-areas"], queryFn: getDeliveryAreas });

  if (shop.isPending || delivery.isPending || areas.isPending) return <ListPageSkeleton padded={false} />;
  const error = shop.error ?? delivery.error ?? areas.error;
  if (error || !shop.data || !delivery.data || !areas.data) return <PageError error={error} retry={() => { void delivery.refetch(); void areas.refetch(); }} homeHref="/dashboard/shops" />;

  // The editor opens with what is saved; after a save it opens again with the answer.
  return <Editor key={JSON.stringify(delivery.data)} shopId={id} shopName={shop.data.name} shopStatus={shop.data.status} saved={delivery.data} regions={areas.data} />;
}

function Editor({ shopId, shopName, shopStatus, saved, regions }: { shopId: string; shopName: string; shopStatus: string; saved: ShopDelivery; regions: DeliveryArea[] }) {
  const toast = usePrimeReactToast();
  const queryClient = useQueryClient();
  const { can } = usePermissions();
  const editable = can("run shops") && !can("view vendors") && !CATALOGUE_CLOSED.has(shopStatus);
  const [pickup, setPickup] = useState(saved.allows_pickup);
  const [served, setServed] = useState<Map<string, Terms>>(() => new Map(saved.areas.map((a) => [a.delivery_area_id, { fee: a.fee, usual_time: a.usual_time, allows_pay_on_delivery: a.allows_pay_on_delivery, pay_on_delivery_up_to: a.pay_on_delivery_up_to }])));
  const [dirty, setDirty] = useState(false);

  const change = (next: Map<string, Terms>) => {
    setServed(next);
    setDirty(true);
  };
  const toggle = (areaId: string, on: boolean, defaults: Terms) => {
    const next = new Map(served);
    if (on) next.set(areaId, defaults);
    else next.delete(areaId);
    change(next);
  };
  const setTerms = (areaId: string, terms: Partial<Terms>) => {
    const next = new Map(served);
    const current = next.get(areaId);
    if (current) next.set(areaId, { ...current, ...terms });
    change(next);
  };

  const save = useMutation({
    mutationFn: () => saveShopDelivery(shopId, { allows_pickup: pickup, areas: Array.from(served, ([delivery_area_id, t]) => ({ delivery_area_id, ...t })) }),
    onSuccess: async (response) => {
      queryClient.setQueryData(["shop-delivery", shopId], response.data);
      toast.success(response.message);
    },
  });
  const missingTime = Array.from(served.values()).some((t) => !t.usual_time.trim());

  return (
    <div className="space-y-5">
      <PageHeader
        title="Delivery"
        back={{ href: `/dashboard/shops/${shopId}`, label: shopName }}
        subtitle={`Where ${shopName} delivers, for how much, and whether buyers may collect. Buyers see this at checkout.`}
        actions={editable && (
          <Button icon="pi pi-check" label="Save" disabled={!dirty || missingTime || (!pickup && served.size === 0)} loading={save.isPending}
            onClick={() => confirmAction({ header: "Save delivery?", message: `${served.size} ${served.size === 1 ? "area" : "areas"}${pickup ? ", and buyers may collect" : ", no collection"}. Checkout uses it at once.`, acceptLabel: "Save", accept: () => save.mutateAsync() })} />
        )}
      />
      {!pickup && served.size === 0 && <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">Deliver to at least one area, or let buyers collect: otherwise nobody can order.</p>}

      <Card title="Collection">
        <SwitchRow label="Buyers may collect" hint="From your default location, free, paying when they collect." checked={pickup} disabled={!editable} onChange={(on) => { setPickup(on); setDirty(true); }} />
      </Card>

      {regions.filter((r) => r.is_active).map((region) => (
        <Region key={region.id} region={region} served={served} editable={editable} toggle={toggle} setTerms={setTerms} change={change} />
      ))}
    </div>
  );
}

/** The terms most of a region's areas share, so one changed area does not become the region's starting point. */
function commonTerms(list: Terms[]): Terms {
  const counts = new Map<string, { terms: Terms; n: number }>();
  for (const terms of list) {
    const key = JSON.stringify(terms);
    const seen = counts.get(key);
    counts.set(key, { terms, n: (seen?.n ?? 0) + 1 });
  }
  let best: { terms: Terms; n: number } | undefined;
  for (const entry of counts.values()) if (!best || entry.n > best.n) best = entry;
  return best ? { ...best.terms } : DEFAULT_TERMS;
}

function Region({ region, served, editable, toggle, setTerms, change }: {
  region: DeliveryArea;
  served: Map<string, Terms>;
  editable: boolean;
  toggle: (areaId: string, on: boolean, defaults: Terms) => void;
  setTerms: (areaId: string, terms: Partial<Terms>) => void;
  change: (next: Map<string, Terms>) => void;
}) {
  const areas = (region.areas ?? []).filter((a) => a.is_active);
  const ticked = areas.filter((a) => served.has(a.id));
  const [terms, setRegionTerms] = useState<Terms>(() => commonTerms(ticked.map((a) => served.get(a.id)!)));

  const applyToAll = (onlyTicked: boolean) => {
    const next = new Map(served);
    for (const a of onlyTicked ? ticked : areas) next.set(a.id, { ...terms });
    change(next);
  };
  const clear = () => {
    const next = new Map(served);
    for (const a of areas) next.delete(a.id);
    change(next);
  };

  return (
    <Card title={`${region.name} (${ticked.length} of ${areas.length})`}
      actions={editable && (
        <div className="flex flex-wrap gap-2">
          <Button size="small" outlined label="Deliver to all here" onClick={() => applyToAll(false)} />
          {ticked.length > 0 && <Button size="small" text label="None here" onClick={clear} />}
        </div>
      )}>
      {editable && (
        <div className="mb-4 grid items-end gap-3 rounded-xl bg-(--bg-muted) p-3 sm:grid-cols-[8rem_10rem_auto_10rem_auto]">
          <label className="text-xs font-semibold">Fee
            <InputNumber value={terms.fee} onValueChange={(e) => setRegionTerms({ ...terms, fee: e.value ?? 0 })} prefix="UGX " min={0} className="mt-1 w-full" inputClassName="w-full" />
          </label>
          <label className="text-xs font-semibold">Usual time
            <InputText value={terms.usual_time} onChange={(e) => setRegionTerms({ ...terms, usual_time: e.target.value })} maxLength={40} className="mt-1 w-full" />
          </label>
          <label className="flex items-center gap-2 pb-2 text-xs font-semibold">
            <Checkbox checked={terms.allows_pay_on_delivery} onChange={(e) => setRegionTerms({ ...terms, allows_pay_on_delivery: !!e.checked, pay_on_delivery_up_to: e.checked ? terms.pay_on_delivery_up_to : null })} /> Pay on delivery
          </label>
          <label className="text-xs font-semibold">Up to (blank: any)
            <InputNumber value={terms.pay_on_delivery_up_to} onValueChange={(e) => setRegionTerms({ ...terms, pay_on_delivery_up_to: e.value ?? null })} prefix="UGX " min={0} disabled={!terms.allows_pay_on_delivery} className="mt-1 w-full" inputClassName="w-full" />
          </label>
          <Button size="small" label="Use for ticked" disabled={ticked.length === 0} onClick={() => applyToAll(true)} />
        </div>
      )}
      <ul className="grid gap-2 md:grid-cols-2">
        {areas.map((area) => {
          const t = served.get(area.id);
          return (
            <li key={area.id} className={`rounded-xl border p-3 ${t ? "border-(--brand) bg-(--brand-light)/40" : "border-(--border-color)"}`}>
              <label className="flex items-center gap-2 font-semibold">
                <Checkbox checked={!!t} disabled={!editable} onChange={(e) => toggle(area.id, !!e.checked, { ...terms })} /> {area.name}
              </label>
              {t && (
                <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
                  <InputNumber value={t.fee} onValueChange={(e) => setTerms(area.id, { fee: e.value ?? 0 })} prefix="UGX " min={0} disabled={!editable} inputClassName="w-full" className="w-full" aria-label={`Fee to ${area.name}`} />
                  <InputText value={t.usual_time} onChange={(e) => setTerms(area.id, { usual_time: e.target.value })} maxLength={40} disabled={!editable} invalid={!t.usual_time.trim()} aria-label={`Usual time to ${area.name}`} />
                  <p className="col-span-2 text-xs text-(--text-muted)">
                    {t.allows_pay_on_delivery ? `Pay on delivery${t.pay_on_delivery_up_to ? ` up to UGX ${t.pay_on_delivery_up_to.toLocaleString("en-UG")}` : ""}` : "Pay before delivery (online payment arrives soon)"}
                  </p>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
