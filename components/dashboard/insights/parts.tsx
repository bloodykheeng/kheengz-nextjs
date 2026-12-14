"use client";

import React, { useRef } from "react";
import Link from "next/link";
import { SelectButton } from "primereact/selectbutton";
import { Tooltip } from "primereact/tooltip";
import InfoHint from "@/components/common/InfoHint";
import FiltersButton from "@/components/dashboard/filters/FiltersButton";
import type { ReportScopeState } from "@/hooks/useReportScope";
import { periodLabel, presetsWithin } from "@/lib/period";
import type { Period } from "@/services/dashboard/dashboard-service";
import PeriodPicker from "./PeriodPicker";

/**
 * A dashboard's shared parts (docs/dashboard-patterns.md §28; Letshego's components/dashboard/insights/parts.tsx):
 * the period bar every page carries, the sentence saying what is shown, the card a chart sits in, the headline figure
 * against the days before, and the quiet arrow that opens the rows a figure counts.
 */

/** Today / Week / Month / Quarter / Year so far (one tap), Pick days, and one Filters dialog (which shop). */
export function PeriodBar({ scope }: { scope: ReportScopeState }) {
  return (
    <div role="group" className="flex flex-wrap items-center gap-2" aria-label="Period and shop">
      <SelectButton
        value={scope.preset}
        options={presetsWithin(scope.maxDays).map((p) => ({ label: p.label, value: p.value }))}
        onChange={(e) => e.value && scope.setPeriod({ preset: e.value })}
        allowEmpty={false}
        aria-label="Period"
      />
      <PeriodPicker from={scope.from} to={scope.to} custom={!scope.preset} maxDays={scope.maxDays} onApply={(r) => scope.setPeriod(r)} />
      <FiltersButton groups={scope.groups} values={scope.values} onApply={scope.setPlace} chips={false} />
    </div>
  );
}

/**
 * What the page shows, on its own row under the buttons: the period, then the filters in force as a sentence, with
 * Clear filters; "Updating" while another period's figures are on their way (the old stay, dimmed).
 */
export function ScopeLine({ scope, prefix, busy }: { scope: ReportScopeState; prefix?: string; busy?: boolean }) {
  return (
    <p className="-mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-(--text-secondary)" aria-label="Showing">
      <i className="pi pi-filter text-xs text-(--text-muted)" aria-hidden />
      <span>{[prefix ?? scope.label, scope.narrowedTo].filter(Boolean).join(" · ")}</span>
      {scope.narrowedTo && (
        <button type="button" onClick={scope.clearPlace} className="inline-flex items-center gap-1 text-xs font-medium text-(--brand-ink) underline">
          <i className="pi pi-times text-[0.6rem]" aria-hidden />
          Clear filters
        </button>
      )}
      {busy && (
        <span role="status" className="inline-flex items-center gap-1.5 text-xs font-medium text-(--brand-ink)">
          <i className="pi pi-spin pi-spinner text-xs" aria-hidden />
          Updating
        </span>
      )}
    </p>
  );
}

/**
 * The chrome every chart sits in: title, an (i) with the rule behind the figure, the arrow to its rows, and the three
 * states besides data. Failed is not empty: "nothing to show" and "could not be loaded" are different facts.
 */
export function ChartCard({ title, subtitle, help, href, openLabel, loading, refreshing = false, error, empty, emptyMessage = "Nothing to show for this period.", height = 300, className = "", children }: {
  title: string;
  subtitle?: React.ReactNode;
  help?: string;
  /** The list of the rows this card counts (the quiet arrow at its corner), and what it opens in words. */
  href?: string;
  openLabel?: string;
  loading?: boolean;
  /** Another period's figures are loading: the ones shown stay, dimmed, until they arrive. */
  refreshing?: boolean;
  error?: boolean;
  empty?: boolean;
  emptyMessage?: string;
  height?: number;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-busy={refreshing || loading || undefined} className={`group min-w-0 rounded-2xl border border-(--border-color) bg-(--bg-card) p-5 shadow-(--shadow-sm) ${className}`} aria-label={title}>
      <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-48">
          <h2 className="m-0 flex items-center gap-1.5 text-base font-semibold text-(--text-primary)">
            {title}
            {help && <InfoHint text={help} title={title} variant="info" />}
          </h2>
          {subtitle && <p className="m-0 mt-0.5 text-xs text-(--text-muted)">{subtitle}</p>}
        </div>
        {href && <OpenLink quiet href={href} label={`Open ${openLabel ?? title.toLowerCase()}`} />}
      </header>
      {loading ? (
        <div className="animate-pulse rounded-xl bg-(--border-color)" style={{ height }} aria-label={`Loading ${title}`} />
      ) : error ? (
        <div className="flex flex-col items-center justify-center gap-1 text-center" style={{ height }}>
          <i className="pi pi-exclamation-triangle text-xl text-amber-500" aria-hidden />
          <p className="m-0 text-sm text-(--text-muted)">This could not be loaded.</p>
        </div>
      ) : empty ? (
        <div className="flex flex-col items-center justify-center gap-1 text-center" style={{ height }}>
          <i className="pi pi-chart-bar text-2xl text-(--text-muted)" aria-hidden />
          <p className="m-0 text-sm text-(--text-muted)">{emptyMessage}</p>
        </div>
      ) : (
        <div className={`transition-opacity ${refreshing ? "opacity-50" : ""}`}>{children}</div>
      )}
    </section>
  );
}

/** "+20%", "-8%", "new", or nothing when there is nothing to compare. */
function change(value: number, previous: number): { text: string; up: boolean } | null {
  if (previous === 0) return value > 0 ? { text: "new", up: true } : null;
  const pct = Math.round(((value - previous) / previous) * 100);
  return pct === 0 ? { text: "same", up: true } : { text: `${pct > 0 ? "+" : ""}${pct}%`, up: pct > 0 };
}

/**
 * The change badge and, on hover or keyboard focus, a card that says what it compares: the period and its figure,
 * the days before and theirs, the change. It stays while the pointer is on it, so its figures can be copied.
 */
function ChangeBadge({ delta, value, previous, period, format, goodWhenDown }: {
  delta: { text: string; up: boolean };
  value: number;
  previous: number;
  period?: Period;
  format: (n: number) => string;
  goodWhenDown: boolean;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const good = goodWhenDown ? !delta.up || delta.text === "same" : delta.up;
  const tone = good ? "text-green-700 dark:text-green-400" : "text-red-600 dark:text-red-400";
  const before = period ? periodLabel(period.previous.from, period.previous.to) : "the period before";
  const days = period ? Math.round((Date.parse(period.to) - Date.parse(period.from)) / 86_400_000) + 1 : 0;
  return (
    <>
      <span ref={ref} tabIndex={0} aria-label={`${delta.text} against ${before}: ${format(value)} now, ${format(previous)} then`}
        className={`cursor-default rounded text-xs font-semibold outline-none focus-visible:ring-2 focus-visible:ring-(--brand) ${tone}`}>
        <i className={`pi ${delta.up ? "pi-arrow-up-right" : "pi-arrow-down-right"} mr-0.5 text-[10px]`} aria-hidden />
        {delta.text}
      </span>
      <Tooltip target={ref as React.RefObject<HTMLElement>} position="bottom" event="both" showDelay={80} autoHide={false}
        pt={{ text: { className: "bg-(--bg-card)! text-(--text-primary)! border border-(--border-color) rounded-xl! shadow-lg! p-3!" }, arrow: { className: "hidden!" } }}>
        <div className="min-w-60 cursor-text text-xs font-normal select-text">
          <p className="m-0 font-semibold">{period ? periodLabel(period.from, period.to) : "This period"}</p>
          <p className="m-0 mt-0.5 text-(--text-muted)">{period ? `Against the ${days} day${days === 1 ? "" : "s"} just before` : "Against the period before"}</p>
          <dl className="m-0 mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
            <dt className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-(--brand)" aria-hidden />This period</dt>
            <dd className="m-0 text-right font-semibold tabular-nums">{format(value)}</dd>
            <dt className="flex items-center gap-1.5 text-(--text-secondary)"><span className="size-2 rounded-full bg-(--text-muted)" aria-hidden />{before}</dt>
            <dd className="m-0 text-right tabular-nums text-(--text-secondary)">{format(previous)}</dd>
            <div className="col-span-2 my-0.5 border-t border-(--border-color)" aria-hidden />
            <dt>Change</dt>
            <dd className={`m-0 text-right font-semibold ${tone}`}>{delta.text}</dd>
          </dl>
        </div>
      </Tooltip>
    </>
  );
}

/** A headline figure, its change against the days before, a line under it, and where it leads. */
export function KpiCard({ label, value, previous, period, shown, format, hint, icon, href, openLabel, loading, goodWhenDown = false }: {
  label: string;
  value: number | undefined;
  previous?: number;
  /** The days compared, for the change badge's card. */
  period?: Period;
  /** How to show it, when not a plain count ("UGX 1.2M"). */
  shown?: string;
  /** The figure in full in the change card ("UGX 1,234,000"); a plain count when left out. */
  format?: (n: number) => string;
  hint?: React.ReactNode;
  icon: string;
  /** The list of the rows this figure counts (the arrow at the corner). */
  href?: string;
  openLabel?: string;
  loading?: boolean;
  /** Fewer is better (cancelled orders): a rise shows red. */
  goodWhenDown?: boolean;
}) {
  const delta = value !== undefined && previous !== undefined ? change(value, previous) : null;
  const full = format ?? ((n: number) => n.toLocaleString("en-UG"));
  return (
    <div className="group flex h-full flex-col rounded-2xl border border-(--border-color) bg-(--bg-card) p-4 shadow-(--shadow-sm)">
      <div className="flex items-center gap-2.5">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-(--brand-light) text-(--brand-ink)" aria-hidden>
          <i className={`pi ${icon} text-sm`} />
        </span>
        <p className="m-0 min-w-0 flex-1 text-sm font-medium text-(--text-secondary)">{label}</p>
        {href && <OpenLink quiet href={href} label={`Open ${openLabel ?? label.toLowerCase()}`} />}
      </div>
      {loading ? (
        <div className="mt-3 h-8 w-24 animate-pulse rounded bg-(--border-color)" />
      ) : (
        <p className="m-0 mt-3 flex flex-wrap items-baseline gap-2 text-2xl font-bold text-(--text-primary)">
          {shown ?? (value === undefined ? "-" : full(value))}
          {delta && value !== undefined && previous !== undefined && (
            <ChangeBadge delta={delta} value={value} previous={previous} period={period} format={full} goodWhenDown={goodWhenDown} />
          )}
        </p>
      )}
      {hint && <p className="m-0 mt-1 text-xs text-(--text-muted)">{hint}</p>}
    </div>
  );
}

/**
 * The arrow at a card's corner that opens the rows the card counts, period and shop carried over (NICE's OpenLink): a
 * link to press, never the whole card. Quiet: shown when the card is pointed at or the link focused, so a row of cards
 * does not read as a row of arrows; always shown where nothing can hover (phones).
 */
export function OpenLink({ href, label, quiet = false }: { href: string; label: string; quiet?: boolean }) {
  const hidden = quiet ? "opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100" : "";
  return (
    <Link href={href} aria-label={label}
      className={`inline-flex size-7 shrink-0 items-center justify-center rounded-lg text-(--text-muted) no-underline transition hover:bg-(--brand-light) hover:text-(--brand-ink) ${hidden}`}>
      <i className="pi pi-arrow-up-right text-xs" aria-hidden />
    </Link>
  );
}
