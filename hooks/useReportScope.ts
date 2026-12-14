"use client";

import { useMemo } from "react";
import { DateTime } from "luxon";
import { useListParams } from "@/hooks/useListParams";
import type { FilterGroup, FilterValues } from "@/components/dashboard/filters/FiltersButton";
import { describeFilters, filterKeys, filterValuesFrom } from "@/components/dashboard/filters/FiltersButton";
import { shopPicker } from "@/components/dashboard/filters/pickers";
import type { ScopeParams } from "@/services/dashboard/dashboard-service";
import { periodLabel, presetRange, presetsWithin, type PeriodPreset } from "@/lib/period";

/** A day picked ("2026-12-01") as its first or last moment on the person's own clock, in UTC. */
function localMoment(day: string, edge: "start" | "end"): string | undefined {
  const dt = DateTime.fromISO(day);
  if (!day || !dt.isValid) return undefined;
  return (edge === "start" ? dt.startOf("day") : dt.endOf("day")).toUTC().toISO() ?? undefined;
}

/**
 * What a dashboard page is about, held in the URL so a reload or a shared link keeps it (docs/dashboard-patterns.md
 * §28, Letshego's useReportScope): the period (a preset, or `from` / `to` picked) and, in one Filters dialog, one shop.
 * The API counts what the person may see (every shop for Kheengz, theirs for a vendor's people).
 */
export function useReportScope({ defaultPreset = "month", maxDays = 366 }: { defaultPreset?: PeriodPreset; maxDays?: number } = {}) {
  const { getParam, setFilters, pushParams } = useListParams();

  // A preset this page does not offer reads as the page's default.
  const asked = getParam("period") as PeriodPreset;
  const custom = !asked && !!getParam("from") && !!getParam("to");
  const preset: PeriodPreset | null = custom ? null : presetsWithin(maxDays).some((p) => p.value === asked) ? asked : defaultPreset;
  const range = preset ? presetRange(preset) : { from: getParam("from"), to: getParam("to") };

  const groups: FilterGroup[] = useMemo(() => [{ title: "Which shop", fields: [shopPicker()] }], []);
  const values: FilterValues = filterValuesFrom(groups, getParam);

  const params: ScopeParams = {
    // Days the person picked are their own: sent as the first moment of the first day and the last moment of the
    // last day on their browser's clock, in UTC, which the API uses exactly. A preset goes as bare days: the
    // business's days, the owner's exact figures (lib/period.ts).
    from: custom ? localMoment(range.from, "start") : range.from || undefined,
    to: custom ? localMoment(range.to, "end") : range.to || undefined,
    shop_id: values.shop || undefined,
  };

  return {
    params,
    /** The filters in force in words, said under the title instead of chips (ScopeLine); empty when none. */
    narrowedTo: describeFilters(groups, values),
    /** Empties every filter, keeping the period. */
    clearPlace: () => setFilters(Object.fromEntries(filterKeys(groups).map((k) => [k, ""]))),
    preset,
    maxDays,
    from: range.from,
    to: range.to,
    label: periodLabel(range.from, range.to),
    groups,
    values,
    /** A preset, or days picked (PeriodPicker). */
    setPeriod: (next: { preset: PeriodPreset } | { from: string; to: string }) =>
      setFilters("preset" in next ? { period: next.preset, from: "", to: "" } : { period: "", from: next.from, to: next.to }),
    setPlace: (next: FilterValues) => setFilters(next),
    pushParams,
  };
}

export type ReportScopeState = ReturnType<typeof useReportScope>;
