"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Button } from "primereact/button";
import { InputText } from "primereact/inputtext";
import { SelectButton } from "primereact/selectbutton";
import type { DataTablePageEvent, DataTableSortEvent } from "primereact/datatable";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FiRotateCw } from "react-icons/fi";
import { confirmAction } from "@/components/dashboard/ConfirmAction";
import PrimeReactDataTable from "@/components/dashboard/tables/PrimeReactDataTable";
import { PageHeader, StatusTag } from "@/components/dashboard/ui";
import { usePrimeReactToast } from "@/contexts/PrimeReactToastContext";
import { useListParams, columnSortToParam, DEFAULT_PAGE } from "@/hooks/useListParams";
import { useResetWhen } from "@/hooks/useResetOnOpen";
import { usePermissions } from "@/hooks/usePermissions";
import { APP_NAME } from "@/lib/brand";
import { dateTime, timeAgo, ugx } from "@/lib/format";
import type { ExportColumn } from "@/lib/exportRows";
import { getPayouts, retryPayout } from "@/services/money/money-service";
import type { Payout } from "@/services/types/money";

const VIEWS = [
  { label: "All", value: "" },
  { label: "On the way", value: "Sent" },
  { label: "Paid", value: "Paid" },
  { label: "Failed", value: "Failed" },
];

/**
 * Every payout to every shop (docs/payments.md): its whole balance, sent to its verified destination. One that failed
 * three times put the money back on the shop's balance; sending it again makes a new payout.
 */
export default function PayoutsList() {
  const toast = usePrimeReactToast();
  const queryClient = useQueryClient();
  const { can } = usePermissions();
  const { page, pageSize, search, status, sort, sortField, sortOrder, first, pushParams, setFilters } = useListParams();
  const [searchInput, setSearchInput] = useState(search);
  useResetWhen(search, () => setSearchInput(search));

  const filters = { "filter[search]": search || undefined, "filter[status]": status || undefined, sort: sort || undefined };
  const query = useQuery({
    queryKey: ["payouts", page, pageSize, search, status, sort],
    queryFn: () => getPayouts({ ...filters, page, per_page: pageSize }),
    placeholderData: (previous) => previous,
    refetchInterval: 30_000,
  });
  const retry = useMutation({
    mutationFn: (p: Payout) => retryPayout(p.id),
    onSuccess: async (response) => {
      await Promise.all([queryClient.invalidateQueries({ queryKey: ["payouts"] }), queryClient.invalidateQueries({ queryKey: ["money-overview"] })]);
      toast.success(response.message);
    },
  });

  const columns = [
    { field: "shop.name", header: "Shop", body: (p: Payout) => (p.shop ? <Link href={`/dashboard/shops/${p.shop.id}/money`} className="font-semibold text-(--brand-ink) hover:underline">{p.shop.name}</Link> : "") },
    { field: "destination", header: "To", body: (p: Payout) => <span>{p.destination}<span className="block text-xs text-(--text-muted)">{p.account_name} · {p.gateway}{p.is_sandbox ? ", test" : ""}</span></span> },
    { field: "amount", header: "Amount", sortable: true, body: (p: Payout) => <span className="font-semibold">{ugx(p.amount)}<span className="block text-xs font-normal text-(--text-muted)">fee {ugx(p.fee)}</span></span> },
    {
      field: "status", header: "Status", sortable: true,
      body: (p: Payout) => (
        <span>
          <StatusTag status={p.status} raw />
          {p.attempts > 1 && p.status !== "Paid" && <span className="block text-xs text-(--text-muted)">Try {p.attempts}</span>}
          {p.failure_reason && <span className="block max-w-56 text-xs text-red-700">{p.failure_reason}</span>}
          {p.retried_by && <span className="block text-xs text-(--text-muted)">Sent again by {p.retried_by}</span>}
        </span>
      ),
    },
    { field: "created_at", header: "When", sortable: true, type: "date" as const, body: (p: Payout) => <span title={dateTime(p.created_at)}>{timeAgo(p.created_at)}{p.paid_at && <span className="block text-xs text-(--text-muted)">Paid {dateTime(p.paid_at)}</span>}</span> },
  ];
  const exportColumns: ExportColumn<Payout>[] = [
    { header: "Reference", value: (p) => p.reference },
    { header: "Shop", value: (p) => p.shop?.name ?? "" },
    { header: "To", value: (p) => p.destination },
    { header: "Account name", value: (p) => p.account_name },
    { header: "Through", value: (p) => p.gateway },
    { header: "Amount", value: (p) => p.amount },
    { header: "Fee", value: (p) => p.fee },
    { header: "Status", value: (p) => p.status },
    { header: "Tries", value: (p) => p.attempts },
    { header: "Gateway reference", value: (p) => p.provider_reference ?? "" },
    { header: "Why it failed", value: (p) => p.failure_reason ?? "" },
    { header: "Asked", value: (p) => dateTime(p.created_at) },
    { header: "Paid", value: (p) => dateTime(p.paid_at) },
  ];

  return (
    <div className="space-y-5">
      <PageHeader title="Payouts" subtitle="Money sent to shops: each one's whole balance, to the destination it verified." />
      <PrimeReactDataTable<Payout>
        data={query.data?.data ?? []}
        columns={columns}
        loading={query.isPending || query.isPlaceholderData}
        emptyMessage={search ? "No payouts match." : status === "Failed" ? "No payout has failed." : "No payouts yet."}
        fileName={`${APP_NAME} payouts`}
        exportAll={{ fetchPage: (p: number, pp: number) => getPayouts({ ...filters, page: p, per_page: pp }), columns: exportColumns }}
        headerContent={
          <div className="flex flex-wrap items-center gap-2">
            <SelectButton value={status} options={VIEWS} onChange={(e) => pushParams({ status: (e.value as string | null) ?? status, page: DEFAULT_PAGE })} allowEmpty={false} />
            <form onSubmit={(e) => { e.preventDefault(); setFilters({ search: searchInput.trim() }); }} className="flex">
              <InputText value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Shop, number or reference" className="w-56 rounded-r-none! text-sm" />
              <Button type="submit" icon="pi pi-search" severity="secondary" outlined className="rounded-l-none!" aria-label="Search" />
            </form>
          </div>
        }
        pagination={{ total: query.data?.meta.total ?? 0, rows: pageSize, first, onPageChange: (e: DataTablePageEvent) => pushParams({ page: (e.page ?? 0) + 1, pageSize: e.rows }) }}
        sort={{ field: sortField, order: sortOrder, onSort: (e: DataTableSortEvent) => pushParams({ sort: columnSortToParam(e.sortField, e.sortOrder), page: DEFAULT_PAGE }) }}
        rowActions={can("manage payments") ? [{
          key: "retry", icon: <FiRotateCw />, tooltip: "Send it again", severity: "warning",
          hidden: (p) => p.status !== "Failed" || !!p.retried_by,
          onClick: (p) => confirmAction({
            header: `Send ${p.shop?.name ?? "the shop"}'s payout again?`,
            message: "A new payout of the shop's whole balance goes to its destination now. Fix the reason it failed first, if it was the destination.",
            acceptLabel: "Send again",
            accept: () => retry.mutateAsync(p),
          }),
        }] : []}
      />
    </div>
  );
}
