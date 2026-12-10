"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Button } from "primereact/button";
import { InputText } from "primereact/inputtext";
import { SelectButton } from "primereact/selectbutton";
import type { DataTablePageEvent } from "primereact/datatable";
import { useQuery } from "@tanstack/react-query";
import PageError from "@/components/common/PageError";
import PrimeReactDataTable, { viewAction } from "@/components/dashboard/tables/PrimeReactDataTable";
import { PageHeader, StatCard } from "@/components/dashboard/ui";
import { useAppRouter } from "@/hooks/useAppRouter";
import { useListParams, DEFAULT_PAGE } from "@/hooks/useListParams";
import { useResetWhen } from "@/hooks/useResetOnOpen";
import { APP_NAME } from "@/lib/brand";
import { dateTime, ugx } from "@/lib/format";
import type { ExportColumn } from "@/lib/exportRows";
import { getMoneyOverview, getShopBalances } from "@/services/money/money-service";
import type { ShopBalance } from "@/services/types/money";

/** Every shop unless the reader narrows it; the view chosen is in the address (dashboard-patterns §26). */
const VIEWS = [
  { label: "Every shop", value: "" },
  { label: "Owing", value: "owing" },
];

/**
 * Kheengz's money at a glance (docs/payments.md; D41): what it holds for shops and what they owe it, its commission,
 * the refunds and failed payouts waiting on someone, and every shop's balance, the ones owing first.
 */
export default function MoneyOverview() {
  const router = useAppRouter();
  const overview = useQuery({ queryKey: ["money-overview"], queryFn: getMoneyOverview, refetchInterval: 60_000 });
  const { page, pageSize, search, first, getParam, pushParams, setFilters } = useListParams();
  const view = getParam("view");
  const [searchInput, setSearchInput] = useState(search);
  useResetWhen(search, () => setSearchInput(search));
  const filters = { search: search || undefined, owing: view === "owing" ? 1 : undefined };
  const shops = useQuery({
    queryKey: ["money-shops", page, pageSize, search, view],
    queryFn: () => getShopBalances({ ...filters, page, per_page: pageSize }),
    placeholderData: (previous) => previous,
  });

  if (overview.isError) return <PageError error={overview.error} retry={() => void overview.refetch()} homeHref="/dashboard" />;
  const o = overview.data;
  const loading = overview.isPending;

  const columns = [
    { field: "name", header: "Shop", body: (s: ShopBalance) => <span className="font-semibold">{s.name}</span> },
    {
      field: "balance", header: "Balance",
      body: (s: ShopBalance) => <span className={`font-semibold tabular-nums ${s.balance < 0 ? "text-red-700 dark:text-red-300" : ""}`}>{s.balance < 0 ? `Owes ${ugx(-s.balance)}` : `Held ${ugx(s.balance)}`}</span>,
    },
    {
      field: "owing_since", header: "Owing since", type: "date" as const,
      body: (s: ShopBalance) => (
        <span>
          {s.owing_since ? dateTime(s.owing_since) : ""}
          {s.hidden_at ? <span className="block text-xs font-semibold text-red-700">Hidden from buyers</span> : s.warned_at ? <span className="block text-xs text-amber-700">Warned</span> : null}
        </span>
      ),
    },
  ];
  const exportColumns: ExportColumn<ShopBalance>[] = [
    { header: "Shop", value: (s) => s.name },
    { header: "Balance", value: (s) => s.balance },
    { header: "Owing since", value: (s) => dateTime(s.owing_since) },
    { header: "Hidden", value: (s) => (s.hidden_at ? dateTime(s.hidden_at) : "") },
  ];

  return (
    <div className="space-y-5">
      <PageHeader title="Money" subtitle={`What ${APP_NAME} holds for shops, what they owe, and what needs someone.${o?.sandbox ? " Test mode: no money moves." : ""}`} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Held for shops" value={ugx(o?.held_for_shops)} icon="pi-wallet" loading={loading} hint={o ? `${o.payouts_in_flight} payout${o.payouts_in_flight === 1 ? "" : "s"} on the way` : undefined} />
        <StatCard label="Owed by shops" value={ugx(o?.owed_by_shops)} icon="pi-exclamation-circle" tone={o && o.owed_by_shops > 0 ? "danger" : "muted"} loading={loading}
          hint={o ? `${o.shops_owing} owing, ${o.shops_hidden} hidden from buyers` : undefined} />
        <StatCard label="Commission earned" value={ugx(o?.commission_earned)} icon="pi-chart-line" tone="info" loading={loading} hint="Commission and service fees, less those given back" />
        <StatCard label="MarzPay wallet" value={o?.sandbox ? "Test mode" : o?.marzpay_balance !== null && o?.marzpay_balance !== undefined ? ugx(o.marzpay_balance) : "Unknown"} icon="pi-building-columns" tone="muted" loading={loading}
          hint={o?.marzpay_balance_error ?? (o?.sandbox ? "Live keys show the real balance" : "Read from MarzPay just now")} />
      </div>
      {o && (o.refunds_due.count > 0 || o.payouts_failed > 0 || o.payments_pending > 0) && (
        <div className="flex flex-wrap gap-2" role="status">
          {o.refunds_due.count > 0 && <Attention href="/dashboard/refunds?view=owed" tone="danger">{o.refunds_due.count} refund{o.refunds_due.count === 1 ? "" : "s"} owed to buyers: {ugx(o.refunds_due.amount)}</Attention>}
          {o.payouts_failed > 0 && <Attention href="/dashboard/payouts?status=Failed" tone="danger">{o.payouts_failed} payout{o.payouts_failed === 1 ? "" : "s"} failed</Attention>}
          {o.payments_pending > 0 && <Attention href="/dashboard/payments?status=Pending" tone="info">{o.payments_pending} payment{o.payments_pending === 1 ? "" : "s"} waiting on a phone</Attention>}
        </div>
      )}
      <PrimeReactDataTable<ShopBalance>
        data={shops.data?.data ?? []}
        columns={columns}
        loading={shops.isPending || shops.isPlaceholderData}
        emptyMessage={search ? "No shops match." : view === "owing" ? "No shop owes anything." : "No money has moved yet."}
        fileName={`${APP_NAME} shop balances`}
        exportAll={{ fetchPage: (p: number, pp: number) => getShopBalances({ ...filters, page: p, per_page: pp }), columns: exportColumns }}
        headerContent={
          <div className="flex flex-wrap items-center gap-2">
            <SelectButton value={view} options={VIEWS} onChange={(e) => pushParams({ view: (e.value as string | null) ?? view, page: DEFAULT_PAGE })} allowEmpty={false} />
            <form onSubmit={(e) => { e.preventDefault(); setFilters({ search: searchInput.trim() }); }} className="flex">
              <InputText value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Shop name" className="w-48 rounded-r-none! text-sm" />
              <Button type="submit" icon="pi pi-search" severity="secondary" outlined className="rounded-l-none!" aria-label="Search" />
            </form>
          </div>
        }
        pagination={{ total: shops.data?.meta.total ?? 0, rows: pageSize, first, onPageChange: (e: DataTablePageEvent) => pushParams({ page: (e.page ?? 0) + 1, pageSize: e.rows }) }}
        rowActions={[viewAction<ShopBalance>((s) => router.push(`/dashboard/shops/${s.id}/money`), { tooltip: "Open its money" })]}
      />
    </div>
  );
}

function Attention({ href, tone, children }: { href: string; tone: "danger" | "info"; children: React.ReactNode }) {
  const tones = {
    danger: "border-red-200 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950/30 dark:text-red-200",
    info: "border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-900 dark:bg-sky-950/30 dark:text-sky-200",
  };
  return <Link href={href} className={`rounded-full border px-3 py-1.5 text-sm font-semibold hover:underline ${tones[tone]}`}>{children}</Link>;
}
