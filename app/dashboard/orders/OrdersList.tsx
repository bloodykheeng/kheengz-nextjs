"use client";

import React from "react";
import Link from "next/link";
import { SelectButton } from "primereact/selectbutton";
import type { DataTablePageEvent, DataTableSortEvent } from "primereact/datatable";
import { useQuery } from "@tanstack/react-query";
import { DateTime } from "luxon";
import PrimeReactDataTable, { viewAction } from "@/components/dashboard/tables/PrimeReactDataTable";
import ListSearch from "@/components/dashboard/tables/ListSearch";
import { PageHeader, StatusTag } from "@/components/dashboard/ui";
import { useAppRouter } from "@/hooks/useAppRouter";
import { useListParams, columnSortToParam, DEFAULT_PAGE } from "@/hooks/useListParams";
import { usePermissions } from "@/hooks/usePermissions";
import { APP_NAME } from "@/lib/brand";
import { dateTime, timeAgo, ugx } from "@/lib/format";
import { periodLabel } from "@/lib/period";
import type { ExportColumn } from "@/lib/exportRows";
import { getShopOrders } from "@/services/orders/orders-service";
import type { ShopOrder } from "@/services/types/orders";

/** Every order unless the reader narrows it; the view chosen is in the address (dashboard-patterns §26). */
const VIEWS = [
  { label: "All", value: "" },
  { label: "Waiting", value: "waiting" },
  { label: "Open", value: "open" },
];

/** A dashboard card's moves, in words (App\Models\ShopOrder::MOVES). */
const MOVED: Record<string, string> = { placed: "Placed", handed_over: "Handed over", stopped: "Cancelled or returned" };

/** The day a window's edge falls on: a bare day as it is, a picker's instant on the viewer's own clock. */
const dayOf = (value: string) => (value.includes("T") ? DateTime.fromISO(value).toLocal().toISODate() ?? value : value);

/**
 * Shop orders (docs/orders.md): a shop's people see their shops' orders, Kheengz every one. It opens on all of them,
 * newest first; Waiting (Placed, oldest first, since each must be confirmed within 24 hours or it is cancelled) and
 * Open are views the reader picks, kept in the address. The Waiting button counts what is waiting.
 */
export default function OrdersList() {
  const router = useAppRouter();
  const { can } = usePermissions();
  const { page, pageSize, search, sort, sortField, sortOrder, first, getParam, pushParams, setFilters } = useListParams();
  const view = getParam("view");
  const waiting = view === "waiting";
  // A dashboard card's window (docs/dashboard.md): the orders that moved so (placed, handed over, stopped) between
  // these days, in one shop or all, exactly what the card counted.
  const moved = MOVED[getParam("moved")] ? getParam("moved") : "";
  const cardWindow = moved ? { moved, from: getParam("from"), to: getParam("to"), shop: getParam("shop"), shopName: getParam("shopName") } : null;

  const filters = {
    "filter[search]": search || undefined,
    "filter[status]": waiting ? "Placed" : undefined,
    "filter[open]": view === "open" ? 1 : undefined,
    "filter[moved]": cardWindow?.moved || undefined,
    "filter[from]": cardWindow?.from || undefined,
    "filter[to]": cardWindow?.to || undefined,
    "filter[shop_id]": cardWindow?.shop || undefined,
    sort: sort || (waiting ? "created_at" : undefined),
  };
  const query = useQuery({
    queryKey: ["shop-orders", page, pageSize, search, view, sort, cardWindow],
    queryFn: () => getShopOrders({ ...filters, page, per_page: pageSize }),
    placeholderData: (previous) => previous,
    refetchInterval: 60_000,
  });
  const rows = query.data?.data ?? [];
  const everyShop = can("view orders");

  const columns = [
    { field: "reference", header: "Order", body: (o: ShopOrder) => <span className="font-mono font-semibold">{o.reference}</span> },
    ...(everyShop ? [{ field: "shop.name", header: "Shop", body: (o: ShopOrder) => o.shop?.name ?? "" }] : []),
    { field: "buyer.name", header: "Buyer", body: (o: ShopOrder) => <span>{o.buyer.name}<span className="block text-xs text-(--text-muted)">{o.delivery?.area ?? "Collects"}</span></span> },
    { field: "total", header: "Total", sortable: true, body: (o: ShopOrder) => <span className="font-semibold">{ugx(o.total)}</span> },
    { field: "status", header: "Status", sortable: true, body: (o: ShopOrder) => <StatusTag status={o.status} raw /> },
    {
      field: "created_at", header: "Placed", sortable: true, type: "date" as const,
      body: (o: ShopOrder) => (
        <span title={dateTime(o.created_at)}>
          {timeAgo(o.created_at)}
          {o.confirm_by && <span className="block text-xs text-amber-700">Confirm by {dateTime(o.confirm_by)}</span>}
        </span>
      ),
    },
  ];
  const exportColumns: ExportColumn<ShopOrder>[] = [
    { header: "Order", value: (o) => o.reference },
    ...(everyShop ? [{ header: "Shop", value: (o: ShopOrder) => o.shop?.name ?? "" }] : []),
    { header: "Buyer", value: (o) => o.buyer.name },
    { header: "Phone", value: (o) => o.buyer.phone },
    { header: "Area", value: (o) => o.delivery?.area ?? "Collects" },
    { header: "How", value: (o) => o.fulfilment },
    { header: "Payment", value: (o) => o.payment_method },
    { header: "Items", value: (o) => o.items_total },
    { header: "Delivery", value: (o) => o.delivery_fee },
    { header: "Total", value: (o) => o.total },
    { header: "Status", value: (o) => o.status },
    { header: "Placed", value: (o) => dateTime(o.created_at) },
  ];

  return (
    <div className="space-y-5">
      <PageHeader title="Orders" actions={!everyShop && can("run shops") ? <Link href="/dashboard/orders/record" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-(--brand) px-4 text-sm font-semibold text-white hover:opacity-90"><span className="pi pi-plus text-xs" aria-hidden /> Record a sale</Link> : undefined} subtitle={everyShop ? "Every shop's orders. Shops move them on; you can cancel one when a shop cannot be reached." : "Confirm each order within 24 hours, or it is cancelled and the buyer told."} />
      <PrimeReactDataTable<ShopOrder>
        data={rows}
        columns={columns}
        loading={query.isPending || query.isPlaceholderData}
        emptyMessage={search || cardWindow ? "No orders match." : waiting ? "Nothing waiting. New orders show here, and in the bell." : "No orders yet."}
        statusChips={cardWindow && (
          <p className="m-0 flex flex-wrap items-center gap-2 text-sm text-(--text-secondary)" aria-label="Showing">
            <i className="pi pi-filter text-xs text-(--text-muted)" aria-hidden />
            <span>{[`${MOVED[cardWindow.moved]} ${periodLabel(dayOf(cardWindow.from), dayOf(cardWindow.to))}`, cardWindow.shopName].filter(Boolean).join(" · ")}</span>
            <button type="button" onClick={() => setFilters({ moved: "", from: "", to: "", shop: "", shopName: "" })} className="inline-flex items-center gap-1 text-xs font-medium text-(--brand-ink) underline">
              <i className="pi pi-times text-[0.6rem]" aria-hidden /> Every order
            </button>
          </p>
        )}
        fileName={`${APP_NAME} orders`}
        exportAll={{ fetchPage: (p: number, pp: number) => getShopOrders({ ...filters, page: p, per_page: pp }), columns: exportColumns }}
        headerContent={
          <div className="flex flex-wrap items-center gap-2">
            <SelectButton value={view} options={VIEWS.map((v) => ({ ...v, label: v.value === "waiting" && query.data?.waiting ? `Waiting (${query.data.waiting})` : v.label }))}
              onChange={(e) => pushParams({ view: (e.value as string | null) ?? view, page: DEFAULT_PAGE, sort: "" })} allowEmpty={false} />
            <ListSearch value={search} onSearch={(s) => setFilters({ search: s })} placeholder="Number, buyer or phone" label="Search orders" className="w-56" />
          </div>
        }
        pagination={{ total: query.data?.meta.total ?? 0, rows: pageSize, first, onPageChange: (e: DataTablePageEvent) => pushParams({ page: (e.page ?? 0) + 1, pageSize: e.rows }) }}
        sort={{ field: sortField, order: sortOrder, onSort: (e: DataTableSortEvent) => pushParams({ sort: columnSortToParam(e.sortField, e.sortOrder), page: DEFAULT_PAGE }) }}
        rowActions={[viewAction<ShopOrder>((o) => router.push(`/dashboard/orders/${o.id}`))]}
      />
    </div>
  );
}
