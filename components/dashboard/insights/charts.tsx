"use client";

import React, { useMemo } from "react";
import type Highcharts from "highcharts";
import BaseChart from "@/components/common/charts/BaseChart";
import { donutCentreLabel } from "@/components/common/charts/donutCentre";
import { useTheme } from "@/contexts/ThemeContext";
import { num, ugx, ugxShort } from "@/lib/format";
import type { Overview } from "@/services/dashboard/dashboard-service";

/**
 * The dashboard's charts (docs/dashboard-patterns.md §28), each a set of Highcharts options through BaseChart (theme,
 * export menu). Short amounts on the chart ("UGX 1.2M"), full ones in the hover; each draws only what the API gave.
 */

const BRAND = "#0E5E45";
const BRAND_SOFT = "#7FD0AD";
const GOLD = "#D9A21B";

/** Orders as columns, their value as a line on its own axis, by day, week or month. */
export function TrendChart({ trend, exportSubtitle }: { trend: Overview["trend"]; exportSubtitle: string }) {
  const options = useMemo<Highcharts.Options>(
    () => ({
      xAxis: { categories: trend.map((t) => t.label), tickInterval: trend.length > 16 ? Math.ceil(trend.length / 12) : undefined },
      yAxis: [
        { title: { text: "Orders" }, allowDecimals: false, min: 0 },
        { title: { text: "Value" }, min: 0, opposite: true, labels: { formatter() { return ugxShort(Number(this.value)); } } },
      ],
      tooltip: {
        shared: true,
        formatter() {
          const point = trend[this.points?.[0]?.index ?? this.index ?? 0];
          if (!point) return "";
          const days = point.from === point.to ? point.label : `${point.label} (${point.from} to ${point.to})`;
          return `<b>${days}</b><br/>Orders: <b>${num(point.orders)}</b><br/>Value: <b>${ugx(point.value)}</b>`;
        },
      },
      legend: { align: "left", verticalAlign: "top" },
      plotOptions: { column: { borderRadius: 3, borderWidth: 0 }, line: { marker: { radius: 3 } } },
      series: [
        { type: "column", name: "Orders", color: BRAND_SOFT, data: trend.map((t) => t.orders), yAxis: 0 },
        { type: "line", name: "Value", color: BRAND, data: trend.map((t) => t.value), yAxis: 1 },
      ],
    }),
    [trend],
  );
  return <BaseChart options={options} height={300} exportTitle="Orders and their value" exportSubtitle={exportSubtitle} />;
}

/** Where the period's orders went: still with the shop, handed over, stopped, or awaiting payment. */
const STAGES: { label: string; color: string; statuses: string[] }[] = [
  { label: "With the shop", color: GOLD, statuses: ["Placed", "Confirmed", "Packed", "Out for delivery", "Ready for collection"] },
  { label: "Handed over", color: BRAND, statuses: ["Delivered", "Collected"] },
  { label: "Stopped", color: "#DC2626", statuses: ["Cancelled", "Returned"] },
  { label: "Awaiting payment", color: "#94A3B8", statuses: ["Awaiting payment"] },
];

export function stagesOf(statuses: Overview["statuses"]) {
  return STAGES.map((s) => ({ ...s, orders: statuses.filter((r) => s.statuses.includes(r.status)).reduce((n, r) => n + r.orders, 0) })).filter((s) => s.orders > 0);
}

/** The ring's centre text, readable in the dashboard's light or dark (one object per theme, so charts redraw only on a change). */
function useCentreColours() {
  const { theme } = useTheme();
  return useMemo(() => (theme === "dark" ? { valueColor: "#F1F5F9", captionColor: "#94A3B8" } : { valueColor: "#0F172A", captionColor: "#64748B" }), [theme]);
}

const METHOD_COLOURS = [BRAND, GOLD, "#0891B2", "#94A3B8"];

export function StagesDonut({ statuses, exportSubtitle }: { statuses: Overview["statuses"]; exportSubtitle: string }) {
  const colours = useCentreColours();
  const stages = useMemo(() => stagesOf(statuses), [statuses]);
  const total = stages.reduce((n, s) => n + s.orders, 0);
  const options = useMemo<Highcharts.Options>(
    () => ({
      chart: { events: { render: donutCentreLabel({ value: num(total), caption: total === 1 ? "order" : "orders", ...colours }) } },
      tooltip: { pointFormat: "<b>{point.y}</b> orders ({point.percentage:.0f}%)" },
      plotOptions: { pie: { innerSize: "62%", dataLabels: { enabled: false }, showInLegend: true, borderWidth: 0 } },
      legend: { align: "center", verticalAlign: "bottom" },
      series: [{ type: "pie", name: "Orders", data: stages.map((s) => ({ name: s.label, y: s.orders, color: s.color })) }],
    }),
    [stages, total, colours],
  );
  return <BaseChart options={options} height={260} exportTitle="Where the orders went" exportSubtitle={exportSubtitle} />;
}

export function PaymentDonut({ methods, exportSubtitle }: { methods: Overview["payment_methods"]; exportSubtitle: string }) {
  const colours = useCentreColours();
  const total = methods.reduce((n, m) => n + m.value, 0);
  const options = useMemo<Highcharts.Options>(
    () => ({
      chart: { events: { render: donutCentreLabel({ value: ugxShort(total), caption: "ordered", ...colours }) } },
      tooltip: {
        formatter() {
          const m = methods[this.index];
          return m ? `<b>${m.method}</b><br/>${ugx(m.value)} · ${num(m.orders)} order${m.orders === 1 ? "" : "s"} (${Math.round(this.percentage ?? 0)}%)` : "";
        },
      },
      plotOptions: { pie: { innerSize: "62%", dataLabels: { enabled: false }, showInLegend: true, borderWidth: 0 } },
      legend: { align: "center", verticalAlign: "bottom" },
      series: [{ type: "pie", name: "Value", data: methods.map((m, i) => ({ name: m.method, y: m.value, color: METHOD_COLOURS[i % METHOD_COLOURS.length] })) }],
    }),
    [methods, total, colours],
  );
  return <BaseChart options={options} height={260} exportTitle="How orders are paid" exportSubtitle={exportSubtitle} />;
}

/** The leaders by value, as horizontal bars with the short amount at each bar's end. */
export function TopBars({ rows, title, exportSubtitle }: { rows: { name: string; value: number; detail: string }[]; title: string; exportSubtitle: string }) {
  const options = useMemo<Highcharts.Options>(
    () => ({
      xAxis: { categories: rows.map((r) => r.name), labels: { style: { textOverflow: "ellipsis" } } },
      yAxis: { title: { text: undefined }, min: 0, labels: { formatter() { return ugxShort(Number(this.value)); } } },
      legend: { enabled: false },
      tooltip: {
        formatter() {
          const r = rows[this.index];
          return r ? `<b>${r.name}</b><br/>${ugx(r.value)}<br/>${r.detail}` : "";
        },
      },
      plotOptions: { bar: { borderRadius: 3, borderWidth: 0, dataLabels: { enabled: true, formatter() { return ugxShort(Number(this.y)); } } } },
      series: [{ type: "bar", name: "Value", color: BRAND, data: rows.map((r) => r.value) }],
    }),
    [rows],
  );
  return <BaseChart options={options} height={Math.max(160, rows.length * 44 + 40)} exportTitle={title} exportSubtitle={exportSubtitle} />;
}
