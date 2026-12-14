"use client";

import React, { useState } from "react";
import { SelectButton } from "primereact/selectbutton";
import type { DataTablePageEvent } from "primereact/datatable";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FiCornerUpLeft } from "react-icons/fi";
import { RefundDialog } from "@/components/dashboard/money/RefundDialog";
import PrimeReactDataTable, { viewAction } from "@/components/dashboard/tables/PrimeReactDataTable";
import ListSearch from "@/components/dashboard/tables/ListSearch";
import { PageHeader, StatusTag } from "@/components/dashboard/ui";
import { usePrimeReactToast } from "@/contexts/PrimeReactToastContext";
import { useAppRouter } from "@/hooks/useAppRouter";
import { useListParams, DEFAULT_PAGE } from "@/hooks/useListParams";
import { usePermissions } from "@/hooks/usePermissions";
import { APP_NAME } from "@/lib/brand";
import { dateTime, ugx } from "@/lib/format";
import { ugandanLocal } from "@/lib/phone";
import type { ExportColumn } from "@/lib/exportRows";
import { getRefunds, recordRefund } from "@/services/money/money-service";
import type { ShopOrder } from "@/services/types/orders";

/** Every refund unless the reader narrows it; the view chosen is in the address (dashboard-patterns §26). */
const VIEWS = [
  { label: "All", value: "" },
  { label: "To send", value: "owed" },
  { label: "Sent", value: "sent" },
];

/**
 * Refunds owed to buyers (docs/payments.md; D41): parts paid online that were cancelled or came back. Kheengz sends
 * the money back from its wallet and records the reference here; the shop's balance already paid for it.
 */
export default function RefundsList() {
  const router = useAppRouter();
  const toast = usePrimeReactToast();
  const queryClient = useQueryClient();
  const { can } = usePermissions();
  const { page, pageSize, search, first, getParam, pushParams, setFilters } = useListParams();
  const view = getParam("view");
  const [refunding, setRefunding] = useState<ShopOrder | null>(null);

  const filters = { "filter[pending]": view === "owed" ? 1 : view === "sent" ? 0 : undefined, "filter[search]": search || undefined };
  const query = useQuery({
    queryKey: ["refunds", page, pageSize, view, search],
    queryFn: () => getRefunds({ ...filters, page, per_page: pageSize }),
    placeholderData: (previous) => previous,
  });

  const columns = [
    { field: "reference", header: "Order", body: (o: ShopOrder) => <span><span className="font-mono font-semibold">{o.reference}</span><span className="block text-xs text-(--text-muted)">{o.shop?.name}</span></span> },
    { field: "buyer.name", header: "Buyer", body: (o: ShopOrder) => <span>{o.buyer.name}<span className="block text-xs text-(--text-muted)">{ugandanLocal(o.payment?.phone ?? o.buyer.phone) || o.buyer.phone}</span></span> },
    { field: "refund_due", header: "Amount", body: (o: ShopOrder) => <span className="font-semibold">{ugx(o.refund_due)}<span className="block text-xs font-normal text-(--text-muted)">{o.payment_method}{o.payment ? ` via ${o.payment.gateway}` : ""}</span></span> },
    { field: "status", header: "Why", body: (o: ShopOrder) => <StatusTag status={o.status} raw /> },
    {
      field: "refunded_at", header: "Refund", type: "date" as const,
      body: (o: ShopOrder) => (o.refunded_at
        ? <span><StatusTag status="Sent" raw /><span className="block text-xs text-(--text-muted)">{dateTime(o.refunded_at)}, ref {o.refund_reference}{o.refunded_by ? `, by ${o.refunded_by}` : ""}</span></span>
        : <span><StatusTag status="To send" raw /><span className="block text-xs text-(--text-muted)">paid {dateTime(o.paid_at)}</span></span>),
    },
  ];
  const exportColumns: ExportColumn<ShopOrder>[] = [
    { header: "Order", value: (o) => o.reference },
    { header: "Shop", value: (o) => o.shop?.name ?? "" },
    { header: "Buyer", value: (o) => o.buyer.name },
    { header: "Paid from", value: (o) => o.payment?.phone ?? o.buyer.phone },
    { header: "Through", value: (o) => o.payment?.gateway ?? "" },
    { header: "Gateway reference", value: (o) => o.payment?.provider_reference ?? "" },
    { header: "Owed back", value: (o) => o.refund_due },
    { header: "Why", value: (o) => o.status },
    { header: "Refunded", value: (o) => dateTime(o.refunded_at) },
    { header: "Refund reference", value: (o) => o.refund_reference ?? "" },
  ];

  return (
    <div className="space-y-5">
      <PageHeader title="Refunds" subtitle="Orders paid online that were cancelled or came back. Send the money from the gateway, then record it here." />
      <PrimeReactDataTable<ShopOrder>
        data={query.data?.data ?? []}
        columns={columns}
        loading={query.isPending || query.isPlaceholderData}
        emptyMessage={search ? "No refunds match." : view === "owed" ? "No refunds waiting." : view === "sent" ? "No refunds sent yet." : "No refunds yet. A part paid online that is cancelled or comes back shows here."}
        fileName={`${APP_NAME} refunds`}
        exportAll={{ fetchPage: (p: number, pp: number) => getRefunds({ ...filters, page: p, per_page: pp }), columns: exportColumns }}
        headerContent={
          <div className="flex flex-wrap items-center gap-2">
            <ListSearch value={search} onSearch={(s) => setFilters({ search: s })} placeholder="Order, buyer, phone, shop" label="Search refunds" />
            <SelectButton value={view} options={VIEWS} onChange={(e) => pushParams({ view: (e.value as string | null) ?? view, page: DEFAULT_PAGE })} allowEmpty={false} />
          </div>
        }
        pagination={{ total: query.data?.meta.total ?? 0, rows: pageSize, first, onPageChange: (e: DataTablePageEvent) => pushParams({ page: (e.page ?? 0) + 1, pageSize: e.rows }) }}
        rowActions={[
          ...(can("manage payments") ? [{ key: "refund", icon: <FiCornerUpLeft />, tooltip: "Record the refund", severity: "danger" as const, onClick: setRefunding, hidden: (o: ShopOrder) => !!o.refunded_at }] : []),
          viewAction<ShopOrder>((o) => router.push(`/dashboard/orders/${o.id}`)),
        ]}
      />
      <RefundDialog
        target={refunding ? { id: refunding.id, amount: refunding.refund_due, to: `${refunding.buyer.name} (${ugandanLocal(refunding.payment?.phone ?? refunding.buyer.phone) || refunding.buyer.phone})`, what: `order ${refunding.reference}`, through: refunding.payment?.gateway } : null}
        onClose={() => setRefunding(null)}
        record={recordRefund}
        onDone={async (message) => {
          await Promise.all([queryClient.invalidateQueries({ queryKey: ["refunds"] }), queryClient.invalidateQueries({ queryKey: ["money-overview"] })]);
          toast.success(message);
        }}
      />
    </div>
  );
}
