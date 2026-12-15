"use client";

import React, { useEffect, useState } from "react";
import { Button } from "primereact/button";
import { Dropdown } from "primereact/dropdown";
import { InputText } from "primereact/inputtext";
import type { DataTablePageEvent } from "primereact/datatable";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Dialog } from "@/components/common/Dialog";
import PrimeReactDataTable, { createAction, editAction } from "@/components/dashboard/tables/PrimeReactDataTable";
import { confirmAction, confirmSubmit, guardedClose } from "@/components/dashboard/ConfirmAction";
import { EmptyState, Field, PageHeader, StatusTag, SwitchRow } from "@/components/dashboard/ui";
import { usePrimeReactToast } from "@/contexts/PrimeReactToastContext";
import { useListParams, DEFAULT_PAGE } from "@/hooks/useListParams";
import { useResetOnOpen, useResetWhen } from "@/hooks/useResetOnOpen";
import { APP_NAME } from "@/lib/brand";
import { ugandanLocal } from "@/lib/phone";
import { applyServerErrors, requiredText } from "@/lib/validation";
import { createRider, deleteRider, getRiders, updateRider } from "@/services/orders/orders-service";
import { getVendors } from "@/services/vendors/vendors-service";
import type { Rider } from "@/services/types/orders";

/**
 * A vendor's boda riders (D7): saved once, picked when an order goes out, and told to the buyer by SMS. One who has
 * carried orders is switched off rather than removed, so those orders still say who took them.
 */
export default function RidersList() {
  const toast = usePrimeReactToast();
  const queryClient = useQueryClient();
  const vendors = useQuery({ queryKey: ["vendors", "mine"], queryFn: () => getVendors({ per_page: 50 }) });
  const { page, pageSize, search, first, getParam, pushParams, setFilters } = useListParams();
  const vendorId = getParam("vendor") || vendors.data?.data[0]?.id || "";
  const [searchInput, setSearchInput] = useState(search);
  useResetWhen(search, () => setSearchInput(search));
  const [editing, setEditing] = useState<{ rider: Rider | null } | null>(null);

  const query = useQuery({
    queryKey: ["riders", vendorId, page, pageSize, search],
    queryFn: () => getRiders(vendorId, { search: search || undefined, page, per_page: pageSize }),
    enabled: !!vendorId,
    placeholderData: (previous) => previous,
  });

  const remove = useMutation({
    mutationFn: (rider: Rider) => deleteRider(rider.id),
    onSuccess: async (response) => {
      await queryClient.invalidateQueries({ queryKey: ["riders", vendorId] });
      toast.success(response.message);
    },
  });

  if (vendors.isSuccess && !vendorId) {
    return <EmptyState icon="pi-truck" title="No business yet" body="Riders belong to a business. Apply to sell first." />;
  }

  const columns = [
    { field: "name", header: "Rider", body: (r: Rider) => <span className="font-semibold">{r.name}</span> },
    { field: "phone", header: "Phone", body: (r: Rider) => ugandanLocal(r.phone) },
    { field: "plate", header: "Plate", body: (r: Rider) => r.plate ?? "" },
    { field: "orders_count", header: "Orders carried", body: (r: Rider) => r.orders_count ?? 0 },
    { field: "is_active", header: "Status", body: (r: Rider) => <StatusTag status={r.is_active ? "Active" : "Inactive"} raw /> },
  ];

  return (
    <div className="space-y-5">
      <PageHeader title="Riders" subtitle="The boda riders who take your orders. Pick one when an order goes out: the buyer gets their name and phone by SMS." />
      <PrimeReactDataTable<Rider>
        data={query.data?.data ?? []}
        columns={columns}
        loading={!vendorId || query.isPending || query.isPlaceholderData}
        emptyMessage={search ? "No riders match." : "No riders yet. Add the riders you use, or add one the first time an order goes out."}
        fileName={`${APP_NAME} riders`}
        headerContent={
          <div className="flex flex-wrap items-center gap-2">
            {(vendors.data?.data.length ?? 0) > 1 && (
              <Dropdown value={vendorId} options={vendors.data?.data.map((v) => ({ label: v.name, value: v.id }))} onChange={(e) => pushParams({ vendor: e.value as string, page: DEFAULT_PAGE })} className="w-56" />
            )}
            <form onSubmit={(e) => { e.preventDefault(); setFilters({ search: searchInput.trim() }); }} className="flex">
              <InputText value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Name or phone" className="w-56 rounded-r-none! text-sm" />
              <Button type="submit" icon="pi pi-search" severity="secondary" outlined className="rounded-l-none!" aria-label="Search" />
            </form>
          </div>
        }
        pagination={{ total: query.data?.meta.total ?? 0, rows: pageSize, first, onPageChange: (e: DataTablePageEvent) => pushParams({ page: (e.page ?? 0) + 1, pageSize: e.rows }) }}
        rowActions={[
          editAction<Rider>((r) => setEditing({ rider: r })),
          {
            key: "delete", icon: <span className="pi pi-trash" aria-hidden />, tooltip: "Remove", severity: "danger",
            hidden: (r) => (r.orders_count ?? 0) > 0,
            onClick: (r) => confirmAction({ header: `Remove ${r.name}?`, message: "They have carried no orders, so nothing points at them.", danger: true, acceptLabel: "Remove", accept: () => remove.mutateAsync(r) }),
          },
        ]}
        toolbarActions={vendorId ? [{ ...createAction<Rider>(() => setEditing({ rider: null })), label: "Add rider" }] : []}
      />
      <RiderDialog visible={!!editing} vendorId={vendorId} rider={editing?.rider ?? null} onHide={() => setEditing(null)} />
    </div>
  );
}

const schema = z.object({
  name: requiredText("Enter the rider's name.", 2).max(120),
  phone: requiredText("Enter the rider's phone.", 9).max(20),
  plate: z.string().max(20),
  is_active: z.boolean(),
});
type Values = z.infer<typeof schema>;

function RiderDialog({ visible, vendorId, rider, onHide }: { visible: boolean; vendorId: string; rider: Rider | null; onHide: () => void }) {
  const toast = usePrimeReactToast();
  const queryClient = useQueryClient();
  const [formError, setFormError] = useState<string | null>(null);
  const { control, handleSubmit, reset, setError, formState: { errors, isDirty } } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { name: "", phone: "", plate: "", is_active: true } });

  useResetOnOpen(visible, rider?.id ?? "new", () => setFormError(null));
  useEffect(() => {
    if (visible) reset({ name: rider?.name ?? "", phone: rider ? ugandanLocal(rider.phone) : "", plate: rider?.plate ?? "", is_active: rider?.is_active ?? true });
  }, [visible, rider, reset]);

  const save = useMutation({
    mutationFn: (v: Values) => {
      const payload = { name: v.name.trim(), phone: v.phone, plate: v.plate.trim() || null, is_active: v.is_active };
      return rider ? updateRider(rider.id, payload) : createRider(vendorId, payload);
    },
    meta: { skipGlobalError: true },
    onSuccess: async (response) => {
      await queryClient.invalidateQueries({ queryKey: ["riders", vendorId] });
      toast.success(response.message);
      onHide();
    },
    onError: (error) => setFormError(applyServerErrors(error, setError, ["name", "phone", "plate", "is_active"])),
  });

  const close = guardedClose(isDirty, save.isPending, onHide);

  return (
    <Dialog header={rider ? `Edit ${rider.name}` : "Add a rider"} visible={visible} onHide={close} style={{ width: "min(28rem, 95vw)" }} closable={!save.isPending}>
      <form className="space-y-4" noValidate onSubmit={handleSubmit((v) => { setFormError(null); confirmSubmit("this rider", () => save.mutateAsync(v)); })}>
        <Field label="Name" required error={errors.name?.message}>
          <Controller control={control} name="name" render={({ field }) => <InputText {...field} className="w-full" invalid={!!errors.name} />} />
        </Field>
        <Field label="Phone" required error={errors.phone?.message}>
          <Controller control={control} name="phone" render={({ field }) => <InputText {...field} className="w-full" placeholder="Enter the rider's phone number" inputMode="tel" invalid={!!errors.phone} />} />
        </Field>
        <Field label="Number plate" hint="Optional" error={errors.plate?.message}>
          <Controller control={control} name="plate" render={({ field }) => <InputText {...field} className="w-full" placeholder="Enter the number plate" />} />
        </Field>
        {rider && (
          <Controller control={control} name="is_active" render={({ field }) => (
            <SwitchRow label="Takes orders" hint="Off: no longer offered when an order goes out. The orders they carried keep their name." checked={field.value} onChange={field.onChange} />
          )} />
        )}
        {formError && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-300">{formError}</p>}
        <div className="flex justify-end gap-2 border-t border-(--border-color) pt-4">
          <Button type="button" text label="Cancel" onClick={close} disabled={save.isPending} />
          <Button type="submit" icon="pi pi-check" label="Save" loading={save.isPending} />
        </div>
      </form>
    </Dialog>
  );
}
