"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "primereact/button";
import { InputText } from "primereact/inputtext";
import type { DataTablePageEvent } from "primereact/datatable";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Dialog } from "@/components/common/Dialog";
import PrimeReactDataTable, { createAction, editAction, type RowAction } from "@/components/dashboard/tables/PrimeReactDataTable";
import { Field, PageHeader, StatusTag, SwitchRow } from "@/components/dashboard/ui";
import { confirmAction, confirmSubmit, guardedClose } from "@/components/dashboard/ConfirmAction";
import { usePrimeReactToast } from "@/contexts/PrimeReactToastContext";
import { useListParams, DEFAULT_PAGE } from "@/hooks/useListParams";
import { useResetOnOpen, useResetWhen } from "@/hooks/useResetOnOpen";
import { APP_NAME } from "@/lib/brand";
import { plural } from "@/lib/plural";
import { applyServerErrors, requiredText } from "@/lib/validation";
import { createDeliveryArea, deleteDeliveryArea, getDeliveryArea, getDeliveryAreas, updateDeliveryArea } from "@/services/orders/orders-service";
import type { DeliveryArea } from "@/services/types/orders";

/** Country to village is 7 deep in Uganda's register; one spare (DeliveryArea::MAX_DEPTH). */
const MAX_DEPTH = 8;
const BASE = "/dashboard/delivery-areas";

/**
 * Kheengz's one list of places (D40, D42), opened one level at a time: the page shows the places inside `?in=`
 * (the countries without it), by name, paged, with the way back up as a trail. A search looks through every level
 * and shows where each match is. Uganda's register alone is 84,000 places: nothing here reads it whole. Shops ask for
 * a missing place (Requests); a place in use is switched off, never deleted.
 */
export default function DeliveryAreas() {
  const toast = usePrimeReactToast();
  const queryClient = useQueryClient();
  const { page, pageSize, search, first, getParam, pushParams, setFilters } = useListParams();
  const inId = getParam("in");
  const [searchInput, setSearchInput] = useState(search);
  useResetWhen(search, () => setSearchInput(search));
  const [editing, setEditing] = useState<{ place: DeliveryArea | null; parent: DeliveryArea | null; level: string } | null>(null);

  const current = useQuery({ queryKey: ["delivery-areas", "one", inId], queryFn: () => getDeliveryArea(inId), enabled: !!inId });
  const query = useQuery({
    queryKey: ["delivery-areas", "page", inId, search, page, pageSize],
    queryFn: () => getDeliveryAreas({ parentId: search ? undefined : (inId || null), search, page, perPage: pageSize }),
    placeholderData: (previous) => previous,
  });
  const rows = query.data?.data ?? [];
  const here = inId ? current.data?.data ?? null : null;

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["delivery-areas"] });
  const toggle = useMutation({
    mutationFn: (p: DeliveryArea) => updateDeliveryArea(p.id, { is_active: !p.is_active }),
    onSuccess: async (response) => {
      await refresh();
      toast.success(response.data.is_active ? `${response.data.name} is on.` : `${response.data.name} is off, with everything in it.`);
    },
  });
  const remove = useMutation({
    mutationFn: (p: DeliveryArea) => deleteDeliveryArea(p.id),
    onSuccess: async (response) => {
      await refresh();
      toast.success(response.message);
    },
  });

  const open = (p: DeliveryArea) => pushParams({ in: p.id, search: "", page: DEFAULT_PAGE });
  const canHold = (p: DeliveryArea) => (p.depth ?? 1) < MAX_DEPTH;
  // A new place inside another is usually called what its neighbours are.
  const addInside = async (parent: DeliveryArea) => {
    const detail = parent.id === here?.id ? current.data : await queryClient.fetchQuery({ queryKey: ["delivery-areas", "one", parent.id], queryFn: () => getDeliveryArea(parent.id) });
    setEditing({ place: null, parent, level: detail?.child_level ?? "" });
  };

  const askToggle = (p: DeliveryArea) => confirmAction({
    header: p.is_active ? `Switch ${p.name} off?` : `Switch ${p.name} on?`,
    message: p.is_active
      ? `Buyers can no longer choose it${(p.places_count ?? 0) > 0 ? " or anything in it" : ""}, and shops' terms there stop counting. Orders and addresses that name it keep it.`
      : "Buyers can choose it again.",
    acceptLabel: p.is_active ? "Switch off" : "Switch on",
    accept: () => toggle.mutateAsync(p),
  });
  const askDelete = (p: DeliveryArea) => confirmAction({
    header: `Delete ${p.name}?`,
    message: "Only a place nothing points at can go: no places in it, no shop terms, no addresses, orders or requests. Otherwise switch it off. This cannot be undone.",
    danger: true,
    acceptLabel: "Delete",
    accept: () => remove.mutateAsync(p),
  });

  const columns = [
    {
      field: "name",
      header: "Place",
      body: (p: DeliveryArea) => (
        <span className="min-w-0">
          {canHold(p)
            ? <button type="button" onClick={() => open(p)} className="block truncate text-left text-sm font-semibold text-(--brand-ink) hover:underline">{p.name}</button>
            : <span className="block truncate text-sm font-semibold">{p.name}</span>}
          {search && p.ancestors && p.ancestors.length > 0 && (
            <span className="block truncate text-xs text-(--text-muted)">in {p.ancestors.map((a) => a.name).join(" › ")}</span>
          )}
        </span>
      ),
    },
    { field: "level", header: "Level", body: (p: DeliveryArea) => <span className="text-sm">{p.level}</span> },
    {
      field: "places_count",
      header: "Inside",
      body: (p: DeliveryArea) => (p.places_count ?? 0) > 0
        ? <button type="button" onClick={() => open(p)} className="text-sm text-(--brand-ink) hover:underline" aria-label={`Open ${p.name}`}>{plural(p.places_count ?? 0, "place")}</button>
        : <span className="text-sm text-(--text-muted)">None</span>,
    },
    { field: "shops_count", header: "Shops' terms", body: (p: DeliveryArea) => <span className="text-sm">{(p.shops_count ?? 0).toLocaleString()}</span> },
    { field: "is_active", header: "Status", body: (p: DeliveryArea) => <StatusTag status={p.is_active ? "Active" : "Inactive"} raw /> },
  ];

  const rowActions: RowAction<DeliveryArea>[] = [
    { key: "open", icon: <span className="pi pi-folder-open" aria-hidden />, tooltip: "Open", onClick: open, hidden: (p) => !canHold(p) },
    { key: "inside", icon: <span className="pi pi-plus" aria-hidden />, tooltip: "Add inside", onClick: (p) => void addInside(p), hidden: (p) => !canHold(p) },
    editAction<DeliveryArea>((p) => setEditing({ place: p, parent: null, level: p.level })),
    { key: "off", icon: <span className="pi pi-eye-slash" aria-hidden />, tooltip: "Switch off", severity: "warning", onClick: askToggle, hidden: (p) => !p.is_active },
    { key: "on", icon: <span className="pi pi-eye" aria-hidden />, tooltip: "Switch on", severity: "success", onClick: askToggle, hidden: (p) => p.is_active },
    { key: "delete", icon: <span className="pi pi-trash" aria-hidden />, tooltip: "Delete", severity: "danger", onClick: askDelete },
  ];

  const trail = here ? [...(here.ancestors ?? []), { id: here.id, name: here.name }] : [];
  const parentOfHere = trail.length > 1 ? trail[trail.length - 2] : null;
  const levelHref = (id: string | null) => (id ? `${BASE}?in=${id}` : BASE);

  return (
    <div className="space-y-5">
      <PageHeader
        title={search ? "Delivery areas" : here?.name ?? "Delivery areas"}
        subtitle={search
          ? `Every place named like "${search}", at any level.`
          : here ? `${here.level}. The places in it; open one to go a level down.` : "Kheengz's one list of places, by country. Buyers find theirs by name; shops set their delivery terms on any place, covering everything in it."}
        back={inId && !search ? { href: levelHref(parentOfHere?.id ?? null), label: parentOfHere?.name ?? "All countries" } : undefined}
        actions={<Link href={`${BASE}/requests`} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-(--border-color) bg-(--bg-card) px-4 text-sm font-semibold text-(--brand-ink) hover:bg-(--brand-light)"><span className="pi pi-inbox text-xs" aria-hidden />Requests</Link>}
      />
      {inId && !search && (
        <nav aria-label="Where you are" className="flex flex-wrap items-center gap-1 text-sm">
          <Link href={levelHref(null)} className="text-(--brand-ink) hover:underline">All countries</Link>
          {trail.map((t, i) => (
            <React.Fragment key={t.id}>
              <span className="pi pi-angle-right text-xs text-(--text-muted)" aria-hidden />
              {i === trail.length - 1
                ? <span aria-current="page" className="font-semibold text-(--text-primary)">{t.name}</span>
                : <Link href={levelHref(t.id)} className="text-(--brand-ink) hover:underline">{t.name}</Link>}
            </React.Fragment>
          ))}
        </nav>
      )}
      <PrimeReactDataTable<DeliveryArea>
        data={rows}
        columns={columns}
        loading={query.isPending || query.isPlaceholderData}
        emptyMessage={search ? "No place matches. Try another spelling." : here ? `Nothing in ${here.name} yet.` : "No countries yet. Add the first, like Uganda."}
        fileName={`${APP_NAME} delivery areas`}
        headerContent={
          <form onSubmit={(e) => { e.preventDefault(); setFilters({ search: searchInput.trim() }); }} className="flex" role="search">
            <InputText value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Search every level, like Ntinda" aria-label="Search places" className="w-64 rounded-r-none! text-sm" />
            <Button type="submit" icon="pi pi-search" severity="secondary" outlined className="rounded-l-none!" aria-label="Search" />
          </form>
        }
        pagination={{ total: query.data?.meta.total ?? 0, rows: pageSize, first, onPageChange: (e: DataTablePageEvent) => pushParams({ page: (e.page ?? 0) + 1, pageSize: e.rows }) }}
        rowActions={rowActions}
        toolbarActions={search || (here && !canHold(here)) ? [] : [createAction<DeliveryArea>(() => (here ? void addInside(here) : setEditing({ place: null, parent: null, level: "Country" })), here ? `Add in ${here.name}` : "Add a country")]}
      />
      <PlaceDialog visible={!!editing} place={editing?.place ?? null} parent={editing?.parent ?? null} level={editing?.level ?? ""} onHide={() => setEditing(null)} />
    </div>
  );
}

const coordinate = (min: number, max: number) => z.string().trim().refine((v) => v === "" || (!Number.isNaN(Number(v)) && Number(v) >= min && Number(v) <= max), `Between ${min} and ${max}.`);

const schema = z.object({
  name: requiredText("Enter the name, like Ntinda.", 2).max(80),
  level: requiredText("Say what level it is, like District or Parish.", 2).max(40),
  latitude: coordinate(-90, 90),
  longitude: coordinate(-180, 180),
  is_active: z.boolean(),
}).refine((v) => (v.latitude === "") === (v.longitude === ""), { path: ["longitude"], message: "Give both, or neither." });
type Values = z.infer<typeof schema>;

function PlaceDialog({ visible, place, parent, level, onHide }: { visible: boolean; place: DeliveryArea | null; parent: DeliveryArea | null; level: string; onHide: () => void }) {
  const toast = usePrimeReactToast();
  const queryClient = useQueryClient();
  const [formError, setFormError] = useState<string | null>(null);
  const { control, handleSubmit, reset, setError, formState: { errors, isDirty } } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { name: "", level: "", latitude: "", longitude: "", is_active: true } });

  useResetOnOpen(visible, place?.id ?? `new:${parent?.id ?? ""}`, () => setFormError(null));
  useEffect(() => {
    if (visible) reset({ name: place?.name ?? "", level: place?.level ?? level, latitude: place?.latitude ?? "", longitude: place?.longitude ?? "", is_active: place?.is_active ?? true });
  }, [visible, place, level, reset]);

  const save = useMutation({
    mutationFn: (v: Values) => {
      const payload = { name: v.name, level: v.level, is_active: v.is_active, latitude: v.latitude === "" ? null : Number(v.latitude), longitude: v.longitude === "" ? null : Number(v.longitude) };
      return place ? updateDeliveryArea(place.id, payload) : createDeliveryArea({ ...payload, parent_id: parent?.id ?? null });
    },
    meta: { skipGlobalError: true },
    onSuccess: async (response) => {
      await queryClient.invalidateQueries({ queryKey: ["delivery-areas"] });
      toast.success(response.message);
      onHide();
    },
    onError: (error) => setFormError(applyServerErrors(error, setError, ["name", "level", "latitude", "longitude", "is_active"])),
  });
  const close = guardedClose(isDirty, save.isPending, onHide);

  return (
    <Dialog header={place ? `Edit ${place.name}` : parent ? `Add a place in ${parent.name}` : "Add a country"} visible={visible} onHide={close} style={{ width: "min(30rem, 95vw)" }} closable={!save.isPending}>
      <form className="space-y-4" noValidate onSubmit={handleSubmit((v) => { setFormError(null); confirmSubmit("this place", () => save.mutateAsync(v)); })}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" required error={errors.name?.message}>
            <Controller control={control} name="name" render={({ field }) => <InputText {...field} className="w-full" placeholder={parent ? "Ntinda" : "Uganda"} invalid={!!errors.name} />} />
          </Field>
          <Field label="Level" required error={errors.level?.message} hint="As its country names it.">
            <Controller control={control} name="level" render={({ field }) => <InputText {...field} className="w-full" placeholder={parent ? "Parish" : "Country"} invalid={!!errors.level} />} />
          </Field>
        </div>
        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold text-(--text-primary)">Pin on the map <span className="font-normal text-(--text-muted)">(optional)</span></legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Latitude" error={errors.latitude?.message}>
              <Controller control={control} name="latitude" render={({ field }) => <InputText {...field} inputMode="decimal" className="w-full" placeholder="0.3542" invalid={!!errors.latitude} />} />
            </Field>
            <Field label="Longitude" error={errors.longitude?.message}>
              <Controller control={control} name="longitude" render={({ field }) => <InputText {...field} inputMode="decimal" className="w-full" placeholder="32.6141" invalid={!!errors.longitude} />} />
            </Field>
          </div>
        </fieldset>
        <Controller control={control} name="is_active" render={({ field }) => (
          <SwitchRow label="On" hint="Off: buyers can no longer choose it or anything in it. Orders and addresses that name it keep it." checked={field.value} onChange={field.onChange} />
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
