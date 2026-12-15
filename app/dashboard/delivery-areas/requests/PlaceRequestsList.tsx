"use client";

import React, { useState } from "react";
import type { AxiosError } from "axios";
import { Button } from "primereact/button";
import { Dialog } from "@/components/common/Dialog";
import { InputText } from "primereact/inputtext";
import { SelectButton } from "primereact/selectbutton";
import type { DataTablePageEvent, DataTableSortEvent } from "primereact/datatable";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import PrimeReactDataTable, { viewAction } from "@/components/dashboard/tables/PrimeReactDataTable";
import { RecordDetailsDialog } from "@/components/dashboard/audit";
import FiltersButton, { filterValuesFrom, type FilterGroup } from "@/components/dashboard/filters/FiltersButton";
import { optionsOf } from "@/components/dashboard/filters/pickers";
import { Field, PageHeader, StatusTag } from "@/components/dashboard/ui";
import DeliveryAreaPicker from "@/components/dashboard/delivery/DeliveryAreaPicker";
import { ReasonDialog } from "@/components/dashboard/vendors/PayoutDestinationsCard";
import { confirmSubmit } from "@/components/dashboard/ConfirmAction";
import { usePrimeReactToast } from "@/contexts/PrimeReactToastContext";
import { useListParams, columnSortToParam, DEFAULT_PAGE } from "@/hooks/useListParams";
import { useResetOnOpen, useResetWhen } from "@/hooks/useResetOnOpen";
import { APP_NAME } from "@/lib/brand";
import { dateTime } from "@/lib/format";
import type { ApiErrorBody } from "@/lib/validation";
import { addRequestedDeliveryArea, declineDeliveryAreaRequest, getDeliveryArea, getDeliveryAreaRequests } from "@/services/orders/orders-service";
import { DELIVERY_AREA_REQUEST_STATUSES, type DeliveryArea, type DeliveryAreaRequest } from "@/services/types/orders";

type ChosenPlace = Pick<DeliveryArea, "id" | "name" | "label">;

/**
 * Shops asking for a place the list lacks (D42), newest first, every request unless the Admin filters (Pending is a
 * filter away). Answer each with a new place where the shop said, one that already fits, or a reason. Whoever asked
 * is told either way. Copied from category requests.
 */
export default function PlaceRequestsList() {
  const toast = usePrimeReactToast();
  const queryClient = useQueryClient();
  const { page, pageSize, search, status, sort, sortField, sortOrder, first, getParam, pushParams, setFilters } = useListParams();
  const [searchInput, setSearchInput] = useState(search);
  useResetWhen(search, () => setSearchInput(search));
  const [adding, setAdding] = useState<DeliveryAreaRequest | null>(null);
  const [declining, setDeclining] = useState<DeliveryAreaRequest | null>(null);
  const [viewing, setViewing] = useState<DeliveryAreaRequest | null>(null);
  const shownStatus = status || undefined;

  const filterGroups: FilterGroup[] = [
    { title: "Request", fields: [{ type: "select", key: "status", label: "Status", options: optionsOf(DELIVERY_AREA_REQUEST_STATUSES), placeholder: "Any status" }] },
  ];
  const filters = { "filter[search]": search || undefined, "filter[status]": shownStatus, sort: sort || undefined };
  const query = useQuery({
    queryKey: ["delivery-area-requests", page, pageSize, search, shownStatus, sort],
    queryFn: () => getDeliveryAreaRequests({ ...filters, page, per_page: pageSize }),
    placeholderData: (previous) => previous,
  });

  const decline = useMutation({
    mutationFn: ({ id, answer }: { id: string; answer: string }) => declineDeliveryAreaRequest(id, answer),
    onSuccess: async (response) => {
      await queryClient.invalidateQueries({ queryKey: ["delivery-area-requests"] });
      toast.success(response.message);
    },
  });

  const columns = [
    { field: "name", header: "Asked for", sortable: true, body: (r: DeliveryAreaRequest) => (
      <span>
        <span className="block font-medium">{r.name}</span>
        <span className="block text-xs text-(--text-muted)">In {r.parent?.label}</span>
        {r.note && <span className="block text-xs text-(--text-secondary)">“{r.note}”</span>}
      </span>
    ) },
    { field: "shop", header: "Shop", body: (r: DeliveryAreaRequest) => <span className="text-sm">{r.shop?.name}<span className="block text-xs text-(--text-muted)">{r.created_by?.name}</span></span> },
    { field: "status", header: "Status", sortable: true, body: (r: DeliveryAreaRequest) => (
      <span>
        <StatusTag status={r.status} raw />
        {r.area && <span className="block text-xs text-(--text-muted)">{r.area.label}</span>}
        {r.status === "Declined" && r.answer && <span className="block text-xs text-(--text-muted)">{r.answer}</span>}
      </span>
    ) },
    { field: "created_at", header: "Asked", sortable: true, body: (r: DeliveryAreaRequest) => <span className="text-xs text-(--text-muted)">{dateTime(r.created_at)}</span> },
  ];

  return (
    <div className="space-y-5">
      <PageHeader title="Place requests" subtitle="Shops ask here when the list has no place they deliver to. Answer the same day if you can." back={{ href: "/dashboard/delivery-areas", label: "Delivery areas" }} />
      <PrimeReactDataTable<DeliveryAreaRequest>
        data={query.data?.data ?? []}
        columns={columns}
        loading={query.isPending || query.isPlaceholderData}
        emptyMessage={shownStatus === "Pending" ? "Nothing waiting. Every request is answered." : search || shownStatus ? "No requests match." : "No shop has asked for a place yet."}
        fileName={`${APP_NAME} place requests`}
        headerContent={
          <div className="flex flex-wrap items-center gap-2">
            <form role="search" onSubmit={(e) => { e.preventDefault(); setFilters({ search: searchInput.trim() }); }} className="flex">
              <InputText value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Name asked for" aria-label="Search requests" className="w-56 rounded-r-none! text-sm" />
              <Button type="submit" icon="pi pi-search" severity="secondary" outlined className="rounded-l-none!" aria-label="Search" />
            </form>
            <FiltersButton groups={filterGroups} values={filterValuesFrom(filterGroups, getParam)} onApply={setFilters} />
          </div>
        }
        pagination={{ total: query.data?.meta.total ?? 0, rows: pageSize, first, onPageChange: (e: DataTablePageEvent) => pushParams({ page: (e.page ?? 0) + 1, pageSize: e.rows }) }}
        sort={{ field: sortField, order: sortOrder, onSort: (e: DataTableSortEvent) => pushParams({ sort: columnSortToParam(e.sortField, e.sortOrder), page: DEFAULT_PAGE }) }}
        rowActions={[
          viewAction<DeliveryAreaRequest>((r) => setViewing(r)),
          { key: "add", icon: <span className="pi pi-check" aria-hidden />, tooltip: "Add it", severity: "success", hidden: (r) => r.status !== "Pending", onClick: (r) => setAdding(r) },
          { key: "decline", icon: <span className="pi pi-times" aria-hidden />, tooltip: "Decline", severity: "danger", hidden: (r) => r.status !== "Pending", onClick: (r) => setDeclining(r) },
        ]}
      />
      <RecordDetailsDialog
        header={viewing ? `"${viewing.name}"` : ""}
        visible={!!viewing}
        onHide={() => setViewing(null)}
        record={viewing}
        fields={viewing ? [
          { label: "Asked for", value: viewing.name },
          { label: "Status", value: <StatusTag status={viewing.status} raw /> },
          { label: "Shop", value: viewing.shop?.name },
          { label: "Asked by", value: viewing.created_by?.name },
          { label: "In", value: viewing.parent?.label, wide: true },
          { label: "How buyers know it", value: viewing.note || "Not said", wide: true },
          { label: "Answered with", value: viewing.area?.label ?? (viewing.status === "Pending" ? "Not yet" : "No place"), wide: true },
          { label: "Note to the shop", value: viewing.answer || "None", wide: true },
          { label: "Decided", value: viewing.decided_at ? `${dateTime(viewing.decided_at)}${viewing.decided_by ? ` by ${viewing.decided_by.name}` : ""}` : "Not yet" },
        ] : []}
        footer={viewing && (
          <div className="flex justify-end gap-2">
            <Button label="Close" text onClick={() => setViewing(null)} />
            {viewing.status === "Pending" && <Button label="Decline" icon="pi pi-times" outlined severity="danger" onClick={() => { setDeclining(viewing); setViewing(null); }} />}
            {viewing.status === "Pending" && <Button label="Add it" icon="pi pi-check" onClick={() => { setAdding(viewing); setViewing(null); }} />}
          </div>
        )}
      />
      <AddPlaceDialog request={adding} onHide={() => setAdding(null)} />
      <ReasonDialog
        visible={!!declining}
        header={declining ? `Decline "${declining.name}"?` : ""}
        prompt="The shop reads this. Say why, and which place to use instead."
        acceptLabel="Decline"
        onHide={() => setDeclining(null)}
        onSubmit={(answer) => decline.mutateAsync({ id: declining!.id, answer })}
      />
    </div>
  );
}

/** Answer a request: make the place (name, level, where), or point to one that already fits. */
function AddPlaceDialog({ request, onHide }: { request: DeliveryAreaRequest | null; onHide: () => void }) {
  const toast = usePrimeReactToast();
  const queryClient = useQueryClient();
  const visible = !!request;
  const [mode, setMode] = useState<"new" | "existing">("new");
  const [name, setName] = useState("");
  const [level, setLevel] = useState("");
  const [parent, setParent] = useState<ChosenPlace | null>(null);
  const [existing, setExisting] = useState<ChosenPlace | null>(null);
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState<string | null>(null);

  useResetOnOpen(visible, request?.id ?? "", () => {
    setMode("new");
    setName(request?.name ?? "");
    setLevel("");
    setParent(request?.parent ? { id: request.parent.id, name: request.parent.name, label: request.parent.label } : null);
    setExisting(null);
    setAnswer("");
    setError(null);
    // What places in the one the shop named are usually called.
    if (request?.parent) void getDeliveryArea(request.parent.id).then((d) => setLevel((now) => now || (d.child_level ?? ""))).catch(() => undefined);
  });
  const save = useMutation({
    mutationFn: () => addRequestedDeliveryArea(request!.id, mode === "existing"
      ? { delivery_area_id: existing?.id ?? null, answer: answer || null }
      : { name, level, parent_id: parent?.id ?? null, answer: answer || null }),
    meta: { skipGlobalError: true },
    onSuccess: async (response) => {
      await Promise.all([queryClient.invalidateQueries({ queryKey: ["delivery-area-requests"] }), queryClient.invalidateQueries({ queryKey: ["delivery-areas"] })]);
      toast.success(response.message);
      onHide();
    },
    onError: (e: AxiosError<ApiErrorBody>) => {
      const errors = e.response?.data?.errors;
      setError((errors && Object.values(errors)[0]?.[0]) || e.response?.data?.message || "That did not work. Try again.");
    },
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (mode === "existing" && !existing) return setError("Choose the place that fits.");
    if (mode === "new" && name.trim().length < 2) return setError("Enter the place's name.");
    if (mode === "new" && level.trim().length < 2) return setError("Say what level it is, like Parish or Village.");
    if (mode === "new" && !parent) return setError("Choose the place it is in.");
    confirmSubmit(mode === "existing" ? "this answer" : "this place", () => save.mutateAsync());
  };

  return (
    <Dialog header={request ? `Add "${request.name}"` : ""} visible={visible} onHide={onHide} style={{ width: "min(32rem, 95vw)" }} closable={!save.isPending}>
      <form className="space-y-4" noValidate onSubmit={submit}>
        {/* One way at a time; switching clears nothing the other way needs (dashboard-patterns §26). */}
        <SelectButton value={mode} onChange={(e) => e.value && setMode(e.value)} options={[{ label: "Make it", value: "new" }, { label: "One already fits", value: "existing" }]} />
        {mode === "new" ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name" required>
                <InputText value={name} onChange={(e) => setName(e.target.value)} className="w-full" />
              </Field>
              <Field label="Level" required hint="As its country names it.">
                <InputText value={level} onChange={(e) => setLevel(e.target.value)} className="w-full" placeholder="Enter the level name" />
              </Field>
            </div>
            <Field label="In" required hint={request?.parent ? `The shop said ${request.parent.label}.` : undefined}>
              <DeliveryAreaPicker value={parent} onChange={(p) => setParent(p)} active={false} />
            </Field>
          </>
        ) : (
          <Field label="The place that fits" required>
            <DeliveryAreaPicker value={existing} onChange={(p) => setExisting(p)} />
          </Field>
        )}
        <Field label="Note to the shop" hint="Optional. Sent with the news.">
          <InputText value={answer} onChange={(e) => setAnswer(e.target.value)} className="w-full" maxLength={500} />
        </Field>
        {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-300">{error}</p>}
        <div className="flex justify-end gap-2 border-t border-(--border-color) pt-4">
          <Button type="button" text label="Cancel" onClick={onHide} disabled={save.isPending} />
          <Button type="submit" icon="pi pi-check" label="Add and tell the shop" loading={save.isPending} />
        </div>
      </form>
    </Dialog>
  );
}
