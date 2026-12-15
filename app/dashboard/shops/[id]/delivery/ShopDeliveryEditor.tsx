"use client";

import React, { useState } from "react";
import { useParams } from "next/navigation";
import type { AxiosError } from "axios";
import { Button } from "primereact/button";
import { InputNumber } from "primereact/inputnumber";
import { InputText } from "primereact/inputtext";
import { InputTextarea } from "primereact/inputtextarea";
import { SelectButton } from "primereact/selectbutton";
import type { DataTablePageEvent } from "primereact/datatable";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import PageError from "@/components/common/PageError";
import { Dialog } from "@/components/common/Dialog";
import { confirmAction, confirmSubmit } from "@/components/dashboard/ConfirmAction";
import { ListPageSkeleton } from "@/components/dashboard/RecordSkeleton";
import PrimeReactDataTable, { createAction, editAction, type ToolbarAction } from "@/components/dashboard/tables/PrimeReactDataTable";
import { Card, Field, PageHeader, StatusTag, SwitchRow } from "@/components/dashboard/ui";
import DeliveryAreaPicker from "@/components/dashboard/delivery/DeliveryAreaPicker";
import { useBreadcrumbTitle } from "@/contexts/BreadcrumbContext";
import { usePrimeReactToast } from "@/contexts/PrimeReactToastContext";
import { useListParams } from "@/hooks/useListParams";
import { usePermissions } from "@/hooks/usePermissions";
import { useResetOnOpen, useResetWhen } from "@/hooks/useResetOnOpen";
import { dateTime, placeWhere, ugx } from "@/lib/format";
import type { ApiErrorBody } from "@/lib/validation";
import {
  addShopDeliveryArea,
  getDeliveryAreaRequests,
  getShopDelivery,
  getShopDeliveryAreas,
  removeShopDeliveryAreas,
  requestDeliveryArea,
  saveShopPickup,
  updateShopDeliveryArea,
} from "@/services/orders/orders-service";
import { getShop } from "@/services/vendors/vendors-service";
import type { DeliveryArea, ShopDelivery, ShopDeliveryArea } from "@/services/types/orders";

const CATALOGUE_CLOSED = new Set(["Rejected", "Closed"]);
type ChosenPlace = Pick<DeliveryArea, "id" | "name" | "label">;

/** The first message of a failed save, for a dialog that shows its own error. */
function firstError(e: AxiosError<ApiErrorBody>): string {
  const errors = e.response?.data?.errors;
  return (errors && Object.values(errors)[0]?.[0]) || e.response?.data?.message || "That did not work. Try again.";
}

/**
 * How a shop gets orders to buyers (D42, docs/orders.md): whether buyers may collect, and its terms on places. Terms on
 * a place cover everything under it ("Kampala" covers every village in Kampala); the nearest place with terms wins, so
 * a village can cost more than its district, or be left out. Terms are a paged list, one place at a time. A place
 * missing from the list is asked for, and the Admin adds it.
 */
export default function ShopDeliveryEditor() {
  const { id } = useParams<{ id: string }>();
  const shop = useQuery({ queryKey: ["shop", id], queryFn: () => getShop(id) });
  useBreadcrumbTitle(shop.data?.name);
  const delivery = useQuery({ queryKey: ["shop-delivery", id], queryFn: () => getShopDelivery(id) });
  const { can } = usePermissions();

  if (shop.isPending || delivery.isPending) return <ListPageSkeleton padded={false} />;
  const error = shop.error ?? delivery.error;
  if (error || !shop.data || !delivery.data) return <PageError error={error} retry={() => { void shop.refetch(); void delivery.refetch(); }} homeHref="/dashboard/shops" />;

  const editable = can("run shops") && !can("view vendors") && !CATALOGUE_CLOSED.has(shop.data.status);
  return (
    <div className="space-y-5">
      <PageHeader
        title="Delivery"
        back={{ href: `/dashboard/shops/${id}`, label: shop.data.name }}
        subtitle={`Where ${shop.data.name} delivers, for how much, and whether buyers may collect. Buyers see this at checkout.`}
      />
      {!delivery.data.allows_pickup && delivery.data.delivering_count === 0 && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">Deliver to at least one place, or let buyers collect: otherwise nobody can order.</p>
      )}
      <Collection shopId={id} summary={delivery.data} editable={editable} />
      <Terms shopId={id} summary={delivery.data} editable={editable} />
      <PlaceRequests shopId={id} editable={editable} />
    </div>
  );
}

function Collection({ shopId, summary, editable }: { shopId: string; summary: ShopDelivery; editable: boolean }) {
  const toast = usePrimeReactToast();
  const queryClient = useQueryClient();
  const save = useMutation({
    mutationFn: (on: boolean) => saveShopPickup(shopId, on),
    onSuccess: (response) => {
      queryClient.setQueryData(["shop-delivery", shopId], response.data);
      toast.success(response.message);
    },
  });

  return (
    <Card title="Collection">
      <SwitchRow
        label="Buyers may collect"
        hint="From your default location, free, paying when they collect."
        checked={summary.allows_pickup}
        disabled={!editable || save.isPending}
        onChange={(on) => confirmAction({
          header: on ? "Let buyers collect?" : "Stop collection?",
          message: on ? "Checkout offers collection from your default location at once." : "Buyers can then only have orders delivered.",
          acceptLabel: on ? "Allow" : "Stop",
          accept: () => save.mutateAsync(on),
        })}
      />
    </Card>
  );
}

/** What a row of terms says, in a line. */
function termsLine(t: ShopDeliveryArea): string {
  if (!t.delivers) return "Not delivered, though a place around it is";
  return `${ugx(t.fee ?? 0)}, ${t.usual_time}`;
}

function payLine(t: ShopDeliveryArea): string {
  if (!t.delivers) return "";
  if (!t.allows_pay_on_delivery) return "Pay first";
  return t.pay_on_delivery_up_to ? `Up to ${ugx(t.pay_on_delivery_up_to)}` : "Any amount";
}

function Terms({ shopId, summary, editable }: { shopId: string; summary: ShopDelivery; editable: boolean }) {
  const toast = usePrimeReactToast();
  const queryClient = useQueryClient();
  const { page, pageSize, search, first, pushParams, setFilters } = useListParams();
  const [searchInput, setSearchInput] = useState(search);
  useResetWhen(search, () => setSearchInput(search));
  const [selected, setSelected] = useState<ShopDeliveryArea[]>([]);
  const [editing, setEditing] = useState<ShopDeliveryArea | "new" | null>(null);

  const query = useQuery({
    queryKey: ["shop-delivery-areas", shopId, page, pageSize, search],
    queryFn: () => getShopDeliveryAreas(shopId, { "filter[search]": search || undefined, page, per_page: pageSize }),
    placeholderData: (previous) => previous,
  });
  const refresh = () => Promise.all([
    queryClient.invalidateQueries({ queryKey: ["shop-delivery-areas", shopId] }),
    queryClient.invalidateQueries({ queryKey: ["shop-delivery", shopId] }),
  ]);
  const remove = useMutation({
    mutationFn: (ids: string[]) => removeShopDeliveryAreas(shopId, ids),
    onSuccess: async (response) => {
      setSelected([]);
      await refresh();
      toast.success(response.message);
    },
  });
  const confirmRemove = (rows: ShopDeliveryArea[]) => confirmAction({
    header: rows.length === 1 ? `Remove ${rows[0].place?.name}?` : `Remove ${rows.length} places?`,
    message: "Buyers there then get the terms of the nearest place around it, or no delivery.",
    acceptLabel: "Remove",
    danger: true,
    accept: () => remove.mutateAsync(rows.map((r) => r.id)),
  });

  const columns = [
    { field: "place", header: "Place", body: (t: ShopDeliveryArea) => (
      <span>
        <span className="block font-medium">{t.place?.name}</span>
        {t.place && <span className="block text-xs text-(--text-muted)">{placeWhere(t.place)}</span>}
        {t.place && !t.place.is_active && <span className="block text-xs text-amber-700">Switched off by Kheengz: buyers cannot choose it</span>}
      </span>
    ), exportValue: (t: ShopDeliveryArea) => t.place?.label ?? "" },
    { field: "terms", header: "Terms", body: (t: ShopDeliveryArea) => t.delivers ? <span className="text-sm">{termsLine(t)}</span> : <StatusTag status="Not delivered" raw />, exportValue: termsLine },
    { field: "pay_on_delivery", header: "Pay on delivery", body: (t: ShopDeliveryArea) => <span className="text-sm">{payLine(t)}</span>, exportValue: payLine },
  ];
  const full = summary.places_count >= summary.max_places;
  const toolbar: ToolbarAction<ShopDeliveryArea>[] = editable ? [
    ...(full ? [] : [createAction<ShopDeliveryArea>(() => setEditing("new"), "Add a place")]),
    { key: "remove", label: (rows) => `Remove (${rows.length})`, icon: <span className="pi pi-trash" aria-hidden />, severity: "danger", requiresSelection: true, onClick: (rows) => confirmRemove(rows) },
  ] : [];

  return (
    <Card title={`Places (${summary.delivering_count} delivered${summary.places_count > summary.delivering_count ? `, ${summary.places_count - summary.delivering_count} left out` : ""})`}>
      <p className="mb-3 text-sm text-(--text-secondary)">
        Terms on a place cover every place in it: set them on a district or town, then add a village only where it differs.
        {full && ` You have the most places a shop may have (${summary.max_places}). Use bigger places instead.`}
      </p>
      <PrimeReactDataTable<ShopDeliveryArea>
        data={query.data?.data ?? []}
        columns={columns}
        loading={query.isPending || query.isPlaceholderData}
        emptyMessage={search ? "No place of yours matches." : "No places yet. Add the district or town you deliver to."}
        fileName="Delivery places"
        headerContent={
          <form role="search" onSubmit={(e) => { e.preventDefault(); setFilters({ search: searchInput.trim() }); }} className="flex">
            <InputText value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Place name" aria-label="Search your places" className="w-56 rounded-r-none! text-sm" />
            <Button type="submit" icon="pi pi-search" severity="secondary" outlined className="rounded-l-none!" aria-label="Search" />
          </form>
        }
        pagination={{ total: query.data?.meta.total ?? 0, rows: pageSize, first, onPageChange: (e: DataTablePageEvent) => pushParams({ page: (e.page ?? 0) + 1, pageSize: e.rows }) }}
        selection={editable ? { selected, onChange: setSelected } : undefined}
        toolbarActions={toolbar}
        rowActions={editable ? [
          editAction<ShopDeliveryArea>((t) => setEditing(t)),
          { key: "remove", icon: <span className="pi pi-trash" aria-hidden />, tooltip: "Remove", severity: "danger", onClick: (t) => confirmRemove([t]) },
        ] : []}
      />
      <TermsDialog shopId={shopId} editing={editing} onHide={() => setEditing(null)} onSaved={refresh} />
    </Card>
  );
}

type TermsForm = { delivers: boolean; fee: number | null; usual_time: string; allows_pay_on_delivery: boolean; pay_on_delivery_up_to: number | null };
const NEW_TERMS: TermsForm = { delivers: true, fee: null, usual_time: "Same day", allows_pay_on_delivery: true, pay_on_delivery_up_to: null };

/** Add terms on a place, or change them. A place not delivered keeps no fee or time. */
function TermsDialog({ shopId, editing, onHide, onSaved }: { shopId: string; editing: ShopDeliveryArea | "new" | null; onHide: () => void; onSaved: () => Promise<unknown> }) {
  const toast = usePrimeReactToast();
  const visible = editing !== null;
  const existing = editing && editing !== "new" ? editing : null;
  const [place, setPlace] = useState<ChosenPlace | null>(null);
  const [form, setForm] = useState<TermsForm>(NEW_TERMS);
  const [error, setError] = useState<string | null>(null);
  useResetOnOpen(visible, existing?.id ?? "new", () => {
    setPlace(null);
    setForm(existing ? {
      delivers: existing.delivers,
      fee: existing.fee,
      usual_time: existing.usual_time ?? "Same day",
      allows_pay_on_delivery: existing.allows_pay_on_delivery,
      pay_on_delivery_up_to: existing.pay_on_delivery_up_to,
    } : NEW_TERMS);
    setError(null);
  });
  const set = (patch: Partial<TermsForm>) => setForm((now) => ({ ...now, ...patch }));

  const save = useMutation({
    mutationFn: () => {
      const payload = form.delivers
        ? { delivers: true, fee: form.fee, usual_time: form.usual_time.trim(), allows_pay_on_delivery: form.allows_pay_on_delivery, pay_on_delivery_up_to: form.allows_pay_on_delivery ? form.pay_on_delivery_up_to : null }
        : { delivers: false };
      return existing ? updateShopDeliveryArea(shopId, existing.id, payload) : addShopDeliveryArea(shopId, { ...payload, delivery_area_id: place!.id });
    },
    meta: { skipGlobalError: true },
    onSuccess: async (response) => {
      await onSaved();
      toast.success(response.message);
      onHide();
    },
    onError: (e: AxiosError<ApiErrorBody>) => setError(firstError(e)),
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!existing && !place) return setError("Choose the place.");
    if (form.delivers && form.fee === null) return setError("Say what delivery costs here (0 for free).");
    if (form.delivers && !form.usual_time.trim()) return setError('Say how long it usually takes, like "Same day".');
    confirmSubmit(existing ? "these terms" : "this place", () => save.mutateAsync());
  };

  const name = existing?.place?.label ?? place?.label;
  return (
    <Dialog header={existing ? `Terms for ${existing.place?.name}` : "Add a place"} visible={visible} onHide={onHide} style={{ width: "min(34rem, 95vw)" }} closable={!save.isPending}>
      <form className="space-y-4" noValidate onSubmit={submit}>
        {existing ? (
          <p className="text-sm text-(--text-secondary)">{existing.place?.label}</p>
        ) : (
          <Field label="Place" required hint="A district or town covers every place in it. Not on the list? Ask for it below the table.">
            <DeliveryAreaPicker value={place} onChange={setPlace} />
          </Field>
        )}
        <SelectButton
          value={form.delivers}
          onChange={(e) => e.value !== null && e.value !== undefined && set({ delivers: e.value })}
          options={[{ label: "Deliver here", value: true }, { label: "Leave it out", value: false }]}
          aria-label="Deliver here or not"
        />
        {form.delivers ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Fee" required hint="0 for free.">
                <InputNumber value={form.fee} onValueChange={(e) => set({ fee: e.value ?? null })} prefix="UGX " min={0} max={1000000} className="w-full" inputClassName="w-full" />
              </Field>
              <Field label="Usual time" required>
                <InputText value={form.usual_time} onChange={(e) => set({ usual_time: e.target.value })} maxLength={40} className="w-full" placeholder="Enter how long delivery takes" />
              </Field>
            </div>
            <SwitchRow label="Pay on delivery" hint="The buyer may pay your rider." checked={form.allows_pay_on_delivery} onChange={(on) => set({ allows_pay_on_delivery: on, pay_on_delivery_up_to: on ? form.pay_on_delivery_up_to : null })} />
            {form.allows_pay_on_delivery && (
              <Field label="Up to" hint="Blank: any amount. Bigger orders pay first.">
                <InputNumber value={form.pay_on_delivery_up_to} onValueChange={(e) => set({ pay_on_delivery_up_to: e.value ?? null })} prefix="UGX " min={1000} className="w-full" inputClassName="w-full" />
              </Field>
            )}
          </>
        ) : (
          <p className="rounded-lg bg-(--bg-muted) px-3 py-2 text-sm text-(--text-secondary)">
            Buyers {name ? `in ${name}` : "there"} cannot have orders delivered, though you deliver to a place around it.
          </p>
        )}
        {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-300">{error}</p>}
        <div className="flex justify-end gap-2 border-t border-(--border-color) pt-4">
          <Button type="button" text label="Cancel" onClick={onHide} disabled={save.isPending} />
          <Button type="submit" icon="pi pi-check" label="Save" loading={save.isPending} />
        </div>
      </form>
    </Dialog>
  );
}

/** The places this shop asked for, newest first, five at a time; and asking for another. */
function PlaceRequests({ shopId, editable }: { shopId: string; editable: boolean }) {
  const [asking, setAsking] = useState(false);
  const requests = useInfiniteQuery({
    queryKey: ["delivery-area-requests", "shop", shopId],
    queryFn: ({ pageParam }) => getDeliveryAreaRequests({ "filter[shop_id]": shopId, page: pageParam, per_page: 5 }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.meta.current_page < last.meta.last_page ? last.meta.current_page + 1 : undefined),
  });
  const rows = requests.data?.pages.flatMap((p) => p.data) ?? [];

  return (
    <Card title="Places you asked for" actions={editable && <Button size="small" outlined icon="pi pi-plus" label="Ask for a place" onClick={() => setAsking(true)} />}>
      {requests.isPending ? (
        <p className="text-sm text-(--text-muted)">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-(--text-muted)">None. If a place you deliver to is not on the list, ask for it and Kheengz adds it.</p>
      ) : (
        <ul className="divide-y divide-(--border-color)">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-start justify-between gap-2 py-2 text-sm">
              <span>
                <span className="font-medium">{r.name}</span>
                <span className="block text-xs text-(--text-muted)">In {r.parent?.label}, asked {dateTime(r.created_at)}</span>
                {r.status === "Added" && r.area && <span className="block text-xs text-(--text-secondary)">Added as {r.area.label}. Set your terms there.</span>}
                {r.answer && <span className="block text-xs text-(--text-secondary)">“{r.answer}”</span>}
              </span>
              <StatusTag status={r.status} raw />
            </li>
          ))}
        </ul>
      )}
      {requests.hasNextPage && (
        <Button size="small" text label="Show more" className="mt-2" loading={requests.isFetchingNextPage} onClick={() => void requests.fetchNextPage()} />
      )}
      <AskDialog shopId={shopId} visible={asking} onHide={() => setAsking(false)} />
    </Card>
  );
}

function AskDialog({ shopId, visible, onHide }: { shopId: string; visible: boolean; onHide: () => void }) {
  const toast = usePrimeReactToast();
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [parent, setParent] = useState<ChosenPlace | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  useResetOnOpen(visible, "ask", () => {
    setName("");
    setParent(null);
    setNote("");
    setError(null);
  });
  const ask = useMutation({
    mutationFn: () => requestDeliveryArea(shopId, { name: name.trim(), parent_id: parent!.id, note: note.trim() || null }),
    meta: { skipGlobalError: true },
    onSuccess: async (response) => {
      await queryClient.invalidateQueries({ queryKey: ["delivery-area-requests", "shop", shopId] });
      toast.success(response.message);
      onHide();
    },
    onError: (e: AxiosError<ApiErrorBody>) => setError(firstError(e)),
  });
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 2) return setError("Say what the place is called.");
    if (!parent) return setError("Choose the place it is in, like its district or town.");
    confirmSubmit("this request", () => ask.mutateAsync());
  };

  return (
    <Dialog header="Ask for a place" visible={visible} onHide={onHide} style={{ width: "min(32rem, 95vw)" }} closable={!ask.isPending}>
      <form className="space-y-4" noValidate onSubmit={submit}>
        <p className="text-sm text-(--text-secondary)">Search the list first: most villages are on it. Kheengz adds what is missing and tells you.</p>
        <Field label="Its name" required>
          <InputText value={name} onChange={(e) => setName(e.target.value)} maxLength={80} className="w-full" />
        </Field>
        <Field label="It is in" required hint="The nearest place on the list around it.">
          <DeliveryAreaPicker value={parent} onChange={setParent} />
        </Field>
        <Field label="How buyers know it" hint="Optional: another name, a landmark.">
          <InputTextarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} rows={2} className="w-full" />
        </Field>
        {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-300">{error}</p>}
        <div className="flex justify-end gap-2 border-t border-(--border-color) pt-4">
          <Button type="button" text label="Cancel" onClick={onHide} disabled={ask.isPending} />
          <Button type="submit" icon="pi pi-send" label="Ask" loading={ask.isPending} />
        </div>
      </form>
    </Dialog>
  );
}
