"use client";

import React, { useState } from "react";
import { Button } from "primereact/button";
import { InputText } from "primereact/inputtext";
import { SelectButton } from "primereact/selectbutton";
import type { DataTablePageEvent, DataTableSortEvent } from "primereact/datatable";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FiCornerUpLeft } from "react-icons/fi";
import { RefundDialog } from "@/components/dashboard/money/RefundDialog";
import PrimeReactDataTable from "@/components/dashboard/tables/PrimeReactDataTable";
import { PageHeader, StatusTag } from "@/components/dashboard/ui";
import { usePrimeReactToast } from "@/contexts/PrimeReactToastContext";
import { useListParams, columnSortToParam, DEFAULT_PAGE } from "@/hooks/useListParams";
import { useResetWhen } from "@/hooks/useResetOnOpen";
import { usePermissions } from "@/hooks/usePermissions";
import { APP_NAME } from "@/lib/brand";
import { dateTime, timeAgo, ugx } from "@/lib/format";
import type { ExportColumn } from "@/lib/exportRows";
import { getPayments, refundPayment } from "@/services/money/money-service";
import type { Payment } from "@/services/types/money";

const VIEWS = [
  { label: "All", value: "" },
  { label: "Waiting", value: "Pending" },
  { label: "Paid", value: "Successful" },
  { label: "Failed", value: "Failed" },
  { label: "To refund", value: "refund" },
];

/**
 * Every payment attempt, by buyers for orders and by shops for what they owe (docs/payments.md). Money that landed
 * with nothing left to pay for (a second payment for the same order) is refunded from here.
 */
export default function PaymentsList() {
  const toast = usePrimeReactToast();
  const queryClient = useQueryClient();
  const { can } = usePermissions();
  const { page, pageSize, search, status, sort, sortField, sortOrder, first, pushParams, setFilters } = useListParams();
  const [searchInput, setSearchInput] = useState(search);
  useResetWhen(search, () => setSearchInput(search));
  const [refunding, setRefunding] = useState<Payment | null>(null);

  const filters = {
    "filter[search]": search || undefined,
    "filter[status]": status && status !== "refund" ? status : undefined,
    "filter[refund_due]": status === "refund" ? 1 : undefined,
    sort: sort || undefined,
  };
  const query = useQuery({
    queryKey: ["payments", page, pageSize, search, status, sort],
    queryFn: () => getPayments({ ...filters, page, per_page: pageSize }),
    placeholderData: (previous) => previous,
    refetchInterval: status === "Pending" ? 10_000 : 60_000,
  });

  const columns = [
    {
      field: "reference", header: "For",
      body: (p: Payment) => (
        <span>
          {p.purpose === "Order" && p.order ? <span className="font-mono font-semibold">{p.order.number}</span> : <span className="font-semibold">{p.shop?.name ?? "A shop"}&apos;s debt</span>}
          <span className="block text-xs text-(--text-muted)">{p.purpose === "Order" ? p.order?.buyer_name : "Debt"} · {p.phone ?? p.method}</span>
        </span>
      ),
    },
    { field: "amount", header: "Amount", sortable: true, body: (p: Payment) => <span className="font-semibold">{ugx(p.amount)}{p.gateway_fee > 0 && <span className="block text-xs font-normal text-(--text-muted)">fee {ugx(p.gateway_fee)}</span>}</span> },
    { field: "gateway", header: "Through", body: (p: Payment) => <span>{p.gateway}<span className="block text-xs text-(--text-muted)">{p.method}{p.is_sandbox ? ", test" : ""}</span></span> },
    {
      field: "status", header: "Status", sortable: true,
      body: (p: Payment) => (
        <span>
          <StatusTag status={p.status} raw />
          {p.refund_due && <span className="block text-xs font-semibold text-red-700">Landed twice: refund it</span>}
          {p.refunded_at && <span className="block text-xs text-(--text-muted)">Refunded, ref {p.refund_reference}</span>}
          {p.status === "Failed" && p.failure_reason && <span className="block max-w-56 text-xs text-(--text-muted)">{p.failure_reason}</span>}
        </span>
      ),
    },
    { field: "created_at", header: "When", sortable: true, type: "date" as const, body: (p: Payment) => <span title={dateTime(p.created_at)}>{timeAgo(p.created_at)}{p.provider_reference && <span className="block font-mono text-xs text-(--text-muted)">{p.provider_reference}</span>}</span> },
  ];
  const exportColumns: ExportColumn<Payment>[] = [
    { header: "Reference", value: (p) => p.reference },
    { header: "For", value: (p) => (p.purpose === "Order" ? p.order?.number ?? "" : `${p.shop?.name ?? ""} debt`) },
    { header: "Buyer", value: (p) => p.order?.buyer_name ?? "" },
    { header: "Phone", value: (p) => p.phone ?? "" },
    { header: "Through", value: (p) => p.gateway },
    { header: "Method", value: (p) => p.method },
    { header: "Amount", value: (p) => p.amount },
    { header: "Gateway fee", value: (p) => p.gateway_fee },
    { header: "Status", value: (p) => p.status },
    { header: "Gateway reference", value: (p) => p.provider_reference ?? "" },
    { header: "Why it failed", value: (p) => p.failure_reason ?? "" },
    { header: "Test", value: (p) => (p.is_sandbox ? "Yes" : "No") },
    { header: "Asked", value: (p) => dateTime(p.created_at) },
    { header: "Paid", value: (p) => dateTime(p.paid_at) },
    { header: "Refund reference", value: (p) => p.refund_reference ?? "" },
  ];

  return (
    <div className="space-y-5">
      <PageHeader title="Payments" subtitle="Every payment buyers and shops made, or tried to." />
      <PrimeReactDataTable<Payment>
        data={query.data?.data ?? []}
        columns={columns}
        loading={query.isPending || query.isPlaceholderData}
        emptyMessage={search ? "No payments match." : status === "refund" ? "Nothing to refund." : "No payments yet."}
        fileName={`${APP_NAME} payments`}
        exportAll={{ fetchPage: (p: number, pp: number) => getPayments({ ...filters, page: p, per_page: pp }), columns: exportColumns }}
        headerContent={
          <div className="flex flex-wrap items-center gap-2">
            <SelectButton value={status} options={VIEWS} onChange={(e) => pushParams({ status: (e.value as string | null) ?? status, page: DEFAULT_PAGE })} allowEmpty={false} />
            <form onSubmit={(e) => { e.preventDefault(); setFilters({ search: searchInput.trim() }); }} className="flex">
              <InputText value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Order, phone or reference" className="w-56 rounded-r-none! text-sm" />
              <Button type="submit" icon="pi pi-search" severity="secondary" outlined className="rounded-l-none!" aria-label="Search" />
            </form>
          </div>
        }
        pagination={{ total: query.data?.meta.total ?? 0, rows: pageSize, first, onPageChange: (e: DataTablePageEvent) => pushParams({ page: (e.page ?? 0) + 1, pageSize: e.rows }) }}
        sort={{ field: sortField, order: sortOrder, onSort: (e: DataTableSortEvent) => pushParams({ sort: columnSortToParam(e.sortField, e.sortOrder), page: DEFAULT_PAGE }) }}
        rowActions={can("manage payments") ? [{ key: "refund", icon: <FiCornerUpLeft />, tooltip: "Record the refund", severity: "danger", onClick: setRefunding, hidden: (p) => !p.refund_due }] : []}
      />
      <RefundDialog
        target={refunding ? { id: refunding.id, amount: refunding.amount, to: refunding.phone ?? "the payer", what: `a second payment for ${refunding.order?.number ?? "the same thing"}`, through: refunding.gateway } : null}
        onClose={() => setRefunding(null)}
        record={refundPayment}
        onDone={async (message) => {
          await Promise.all([queryClient.invalidateQueries({ queryKey: ["payments"] }), queryClient.invalidateQueries({ queryKey: ["money-overview"] })]);
          toast.success(message);
        }}
      />
    </div>
  );
}
