"use client";

import React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import InfoHint from "@/components/common/InfoHint";
import { usePermissions } from "@/hooks/usePermissions";
import { useReportScope } from "@/hooks/useReportScope";
import { num, ugx, ugxShort } from "@/lib/format";
import { getOverview, type AttentionKey, type Overview as OverviewData } from "@/services/dashboard/dashboard-service";
import { PaymentDonut, StagesDonut, TopBars, TrendChart } from "./charts";
import { ChartCard, KpiCard, PeriodBar, ScopeLine } from "./parts";

const HELP = `How the figures are counted.

- Period: whole days on Kampala time. Today, Week, Month, Quarter and Year run from their start to today; Pick days takes one day or any range up to a year.
- Against before: each figure moves against the same number of days just before.
- Orders: shop orders the shop was told of in the period (an order paid online counts once its payment lands). Value is what they came to, delivery included.
- Handed over: delivered or collected in the period, whenever they were ordered. Cancelled or returned: stopped in the period.
- Commission: what Kheengz's commission came to on the shops' ledgers in the period, less any given back.
- Every arrow opens the orders it counts, with the same days and shop.`;

/** What needs someone, in words: "3 orders waiting to be confirmed". */
const ATTENTION: Record<AttentionKey, { icon: string; one: string; many: string }> = {
  waiting: { icon: "pi-clock", one: "order waiting to be confirmed", many: "orders waiting to be confirmed" },
  refunds: { icon: "pi-replay", one: "refund to send", many: "refunds to send" },
  failed_payouts: { icon: "pi-exclamation-triangle", one: "payout failed", many: "payouts failed" },
  owing: { icon: "pi-wallet", one: "shop owes Kheengz", many: "shops owe Kheengz" },
  my_debt: { icon: "pi-wallet", one: "of your shops owes Kheengz", many: "of your shops owe Kheengz" },
  vendors: { icon: "pi-id-card", one: "vendor waiting for review", many: "vendors waiting for review" },
  shops: { icon: "pi-shop", one: "shop waiting for review", many: "shops waiting for review" },
  category_requests: { icon: "pi-inbox", one: "category request", many: "category requests" },
  place_requests: { icon: "pi-map-marker", one: "place request", many: "place requests" },
};

/**
 * The dashboard's home figures (docs/dashboard-patterns.md §28; after Letshego's Overview): what needs someone now, the
 * period's orders against the days before, their rhythm, where they went, how they were paid, and the top shops and
 * products. Kheengz sees every shop, a vendor's people theirs (the API decides). Every figure is the API's, and every
 * arrow opens the orders it counts.
 */
export default function Overview() {
  const { can } = usePermissions();
  const everyShop = can("view orders");
  const scope = useReportScope();
  const query = useQuery({
    queryKey: ["dashboard", "overview", scope.params],
    queryFn: () => getOverview(scope.params),
    placeholderData: (previous) => previous,
  });
  const d: OverviewData | undefined = query.data;
  const loading = query.isPending;
  const refreshing = query.isPlaceholderData;
  const f = d?.figures;
  const sentence = scope.label;

  // A card's orders: the same moves, days and shop (GET shop-orders?filter[moved]=...): exactly the rows it counted.
  const ordersLink = (moved: "placed" | "handed_over" | "stopped") => {
    const q = new URLSearchParams({ moved, from: scope.params.from ?? "", to: scope.params.to ?? "" });
    if (scope.values.shop) {
      q.set("shop", scope.values.shop);
      if (scope.values.shopName) q.set("shopName", scope.values.shopName);
    }
    return `/dashboard/orders?${q}`;
  };

  return (
    <section aria-label="Figures" className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="m-0 flex items-center gap-1.5 text-lg font-semibold text-(--text-primary)">
          {everyShop ? "The marketplace" : "Your shops"}
          <InfoHint text={HELP} title="How the figures are counted" variant="info" />
        </h2>
        <PeriodBar scope={scope} />
      </div>
      <ScopeLine scope={scope} prefix={sentence} busy={refreshing} />

      {query.isError && (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800 dark:bg-red-950/30 dark:text-red-300">
          The figures could not be loaded. <button type="button" onClick={() => void query.refetch()} className="font-semibold underline">Try again</button>
        </p>
      )}

      {d && d.attention.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4 dark:border-amber-900/50 dark:bg-amber-950/20">
          <h3 className="m-0 mb-3 text-sm font-semibold text-amber-900 dark:text-amber-200">Needs you now</h3>
          <ul className="m-0 grid list-none gap-2 p-0 sm:grid-cols-2 xl:grid-cols-3">
            {d.attention.map((a) => {
              const words = ATTENTION[a.key];
              return (
                <li key={a.key}>
                  <Link href={a.href} className="flex min-h-11 items-center gap-3 rounded-xl bg-(--bg-card) px-3 py-2 text-sm no-underline shadow-(--shadow-sm) hover:ring-1 hover:ring-amber-300">
                    <i className={`pi ${words.icon} text-amber-700 dark:text-amber-300`} aria-hidden />
                    <span className="min-w-0 flex-1 text-(--text-primary)">
                      <span className="font-bold">{num(a.count)}</span> {a.count === 1 ? words.one : words.many}
                      {a.amount ? <span className="text-(--text-muted)"> · {ugx(a.amount)}</span> : null}
                    </span>
                    <i className="pi pi-angle-right text-xs text-(--text-muted)" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <div className={`grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6 transition-opacity ${refreshing ? "opacity-50" : ""}`}>
        <KpiCard label="Orders" icon="pi-shopping-bag" value={f?.orders.value} previous={f?.orders.previous} period={d?.period} loading={loading}
          href={ordersLink("placed")} openLabel="the orders placed" />
        <KpiCard label="Value ordered" icon="pi-wallet" value={f?.ordered_value.value} previous={f?.ordered_value.previous} period={d?.period} loading={loading}
          shown={f ? ugxShort(f.ordered_value.value) : undefined} format={ugx} href={ordersLink("placed")} openLabel="the orders placed" hint="Items and delivery" />
        <KpiCard label="Average order" icon="pi-calculator" value={f?.average_order.value} previous={f?.average_order.previous} period={d?.period} loading={loading}
          shown={f ? ugxShort(f.average_order.value) : undefined} format={ugx} />
        <KpiCard label="Handed over" icon="pi-check-circle" value={f?.handed_over.value} previous={f?.handed_over.previous} period={d?.period} loading={loading}
          href={ordersLink("handed_over")} openLabel="the orders handed over" hint={f ? `${ugxShort(f.handed_over_value.value)} delivered or collected` : undefined} />
        <KpiCard label="Cancelled or returned" icon="pi-times-circle" value={f?.stopped.value} previous={f?.stopped.previous} period={d?.period} loading={loading}
          href={ordersLink("stopped")} openLabel="the orders cancelled or returned" goodWhenDown />
        <KpiCard label={everyShop ? "Commission earned" : "Commission charged"} icon="pi-percentage" value={f?.commission.value} previous={f?.commission.previous} period={d?.period} loading={loading}
          shown={f ? ugxShort(f.commission.value) : undefined} format={ugx} hint="Less any given back" />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <ChartCard title="Orders and their value" subtitle={d ? `By ${d.period.bucket}` : undefined} className="xl:col-span-2" loading={loading} refreshing={refreshing} error={query.isError}
          empty={!!d && d.trend.every((t) => t.orders === 0)} emptyMessage="No orders in this period." href={ordersLink("placed")} openLabel="the orders placed">
          {d && <TrendChart trend={d.trend} exportSubtitle={sentence} />}
        </ChartCard>
        <ChartCard title="Where the orders went" subtitle="The period's orders, now" loading={loading} refreshing={refreshing} error={query.isError} height={260}
          empty={!!d && d.statuses.length === 0} emptyMessage="No orders in this period.">
          {d && <StagesDonut statuses={d.statuses} exportSubtitle={sentence} />}
        </ChartCard>
        <ChartCard title="How orders are paid" subtitle="By value" loading={loading} refreshing={refreshing} error={query.isError} height={260}
          empty={!!d && d.payment_methods.length === 0} emptyMessage="No orders in this period.">
          {d && <PaymentDonut methods={d.payment_methods} exportSubtitle={sentence} />}
        </ChartCard>
        {d?.top_shops !== null && (
          <ChartCard title="Top shops" subtitle="By value ordered" loading={loading} refreshing={refreshing} error={query.isError} height={220}
            empty={!!d && (d.top_shops?.length ?? 0) === 0} emptyMessage="No orders in this period.">
            {d?.top_shops && <TopBars title="Top shops" exportSubtitle={sentence} rows={d.top_shops.map((s) => ({ name: s.name, value: s.value, detail: `${num(s.orders)} order${s.orders === 1 ? "" : "s"}` }))} />}
          </ChartCard>
        )}
        <ChartCard title="Top products" subtitle="By value ordered" loading={loading} refreshing={refreshing} error={query.isError} height={220}
          className={d?.top_shops === null ? "xl:col-span-2" : ""} empty={!!d && d.top_products.length === 0} emptyMessage="No orders in this period.">
          {d && <TopBars title="Top products" exportSubtitle={sentence} rows={d.top_products.map((p) => ({ name: p.name, value: p.value, detail: `${num(p.quantity)} sold` }))} />}
        </ChartCard>
      </div>
    </section>
  );
}
