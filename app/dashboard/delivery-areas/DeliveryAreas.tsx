"use client";

import React, { useEffect, useState } from "react";
import { Button } from "primereact/button";
import { InputText } from "primereact/inputtext";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Dialog } from "@/components/common/Dialog";
import PageError from "@/components/common/PageError";
import { confirmAction, confirmSubmit, guardedClose } from "@/components/dashboard/ConfirmAction";
import { ListPageSkeleton } from "@/components/dashboard/RecordSkeleton";
import { Card, EmptyState, Field, PageHeader, StatusTag, SwitchRow } from "@/components/dashboard/ui";
import { usePrimeReactToast } from "@/contexts/PrimeReactToastContext";
import { useResetOnOpen } from "@/hooks/useResetOnOpen";
import { applyServerErrors, requiredText } from "@/lib/validation";
import { createDeliveryArea, deleteDeliveryArea, getDeliveryAreas, moveDeliveryArea, updateDeliveryArea } from "@/services/orders/orders-service";
import type { DeliveryArea } from "@/services/types/orders";

/**
 * Kheengz's one list of delivery areas (D40): regions, and the areas in each, in the order buyers pick from.
 * Shops tick the areas they serve and price them. An area in use is switched off, not deleted, so past orders and
 * saved addresses still read. Whole, not paged: a short list every picker needs at once.
 */
export default function DeliveryAreas() {
  const toast = usePrimeReactToast();
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ["delivery-areas"], queryFn: getDeliveryAreas });
  const [editing, setEditing] = useState<{ area: DeliveryArea | null; region: DeliveryArea | null } | null>(null);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["delivery-areas"] });
  const move = useMutation({ mutationFn: ({ area, direction }: { area: DeliveryArea; direction: "up" | "down" }) => moveDeliveryArea(area.id, direction), onSuccess: refresh });
  const remove = useMutation({
    mutationFn: (area: DeliveryArea) => deleteDeliveryArea(area.id),
    onSuccess: async (response) => {
      await refresh();
      toast.success(response.message);
    },
  });

  if (query.isPending) return <ListPageSkeleton padded={false} />;
  if (query.isError) return <PageError error={query.error} retry={() => void query.refetch()} homeHref="/dashboard" />;
  const regions = query.data;

  const rowButtons = (area: DeliveryArea, i: number, count: number) => (
    <span className="flex shrink-0 gap-1">
      <Button icon="pi pi-arrow-up" text rounded size="small" aria-label={`Move ${area.name} up`} disabled={i === 0 || move.isPending} onClick={() => move.mutate({ area, direction: "up" })} />
      <Button icon="pi pi-arrow-down" text rounded size="small" aria-label={`Move ${area.name} down`} disabled={i === count - 1 || move.isPending} onClick={() => move.mutate({ area, direction: "down" })} />
      <Button icon="pi pi-pencil" text rounded size="small" severity="info" aria-label={`Edit ${area.name}`} onClick={() => setEditing({ area, region: null })} />
      <Button icon="pi pi-trash" text rounded size="small" severity="danger" aria-label={`Delete ${area.name}`}
        onClick={() => confirmAction({ header: `Delete ${area.name}?`, message: "Only an area nothing uses can be deleted. One that shops deliver to, or that buyers and orders name, can only be switched off (Edit).", danger: true, acceptLabel: "Delete", accept: () => remove.mutateAsync(area) })} />
    </span>
  );

  return (
    <div className="space-y-5">
      <PageHeader title="Delivery areas" subtitle="The places buyers choose at checkout, region by region. Shops tick the ones they deliver to and set their fee."
        actions={<Button icon="pi pi-plus" label="Add region" onClick={() => setEditing({ area: null, region: null })} />} />
      {regions.length === 0 && <EmptyState icon="pi-map" title="No areas yet" body="Add a region (Kampala), then the areas in it (Ntinda, Kololo)." />}
      {regions.map((region, ri) => (
        <Card key={region.id}
          title={<span className="flex items-center gap-2">{region.name} {!region.is_active && <StatusTag status="Inactive" raw />}</span>}
          actions={<span className="flex items-center gap-1">{rowButtons(region, ri, regions.length)}<Button size="small" outlined icon="pi pi-plus" label="Add area" onClick={() => setEditing({ area: null, region })} /></span>}>
          {(region.areas ?? []).length === 0 ? (
            <p className="text-sm text-(--text-muted)">No areas in {region.name} yet.</p>
          ) : (
            <ul className="divide-y divide-(--border-color)">
              {(region.areas ?? []).map((area, i, all) => (
                <li key={area.id} className="flex items-center gap-3 py-2">
                  <span className="min-w-0 flex-1">
                    <span className="font-medium">{area.name}</span>
                    <span className="ml-2 text-xs text-(--text-muted)">{area.shops_count ?? 0} {area.shops_count === 1 ? "shop" : "shops"}</span>
                  </span>
                  {!area.is_active && <StatusTag status="Inactive" raw />}
                  {rowButtons(area, i, all.length)}
                </li>
              ))}
            </ul>
          )}
        </Card>
      ))}
      <AreaDialog visible={!!editing} area={editing?.area ?? null} region={editing?.region ?? null} onHide={() => setEditing(null)} />
    </div>
  );
}

const schema = z.object({ name: requiredText("Enter the name, like Ntinda.", 2).max(80), is_active: z.boolean() });
type Values = z.infer<typeof schema>;

function AreaDialog({ visible, area, region, onHide }: { visible: boolean; area: DeliveryArea | null; region: DeliveryArea | null; onHide: () => void }) {
  const toast = usePrimeReactToast();
  const queryClient = useQueryClient();
  const [formError, setFormError] = useState<string | null>(null);
  const { control, handleSubmit, reset, setError, formState: { errors, isDirty } } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { name: "", is_active: true } });
  const what = area ? (area.parent_id ? "area" : "region") : region ? "area" : "region";

  useResetOnOpen(visible, area?.id ?? `new:${region?.id ?? ""}`, () => setFormError(null));
  useEffect(() => {
    if (visible) reset({ name: area?.name ?? "", is_active: area?.is_active ?? true });
  }, [visible, area, reset]);

  const save = useMutation({
    mutationFn: (v: Values) => (area ? updateDeliveryArea(area.id, v) : createDeliveryArea({ ...v, parent_id: region?.id ?? null })),
    meta: { skipGlobalError: true },
    onSuccess: async (response) => {
      await queryClient.invalidateQueries({ queryKey: ["delivery-areas"] });
      toast.success(response.message);
      onHide();
    },
    onError: (error) => setFormError(applyServerErrors(error, setError, ["name", "is_active"])),
  });
  const close = guardedClose(isDirty, save.isPending, onHide);

  return (
    <Dialog header={area ? `Edit ${area.name}` : region ? `Add an area in ${region.name}` : "Add a region"} visible={visible} onHide={close} style={{ width: "min(26rem, 95vw)" }} closable={!save.isPending}>
      <form className="space-y-4" noValidate onSubmit={handleSubmit((v) => { setFormError(null); confirmSubmit(`this ${what}`, () => save.mutateAsync(v)); })}>
        <Field label="Name" required error={errors.name?.message}>
          <Controller control={control} name="name" render={({ field }) => <InputText {...field} className="w-full" placeholder={what === "region" ? "Kampala" : "Ntinda"} invalid={!!errors.name} />} />
        </Field>
        <Controller control={control} name="is_active" render={({ field }) => (
          <SwitchRow label="On" hint="Off: buyers no longer see it, and shops cannot pick it. Orders and addresses that name it keep it." checked={field.value} onChange={field.onChange} />
        )} />
        {formError && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-300">{formError}</p>}
        <div className="flex justify-end gap-2 border-t border-(--border-color) pt-4">
          <Button type="button" text label="Cancel" onClick={close} disabled={save.isPending} />
          <Button type="submit" icon="pi pi-check" label="Save" loading={save.isPending} />
        </div>
      </form>
    </Dialog>
  );
}
