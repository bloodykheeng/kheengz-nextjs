import { DateTime } from "luxon";
import { businessNow } from "@/lib/format";

/**
 * The periods a dashboard is read for (docs/dashboard-patterns.md §28, after Letshego's lib/period.ts). The switch's
 * presets ("so far" for the current day, week, month, quarter and year) are the business's days (on the zone the API
 * sends, `businessNow`), sent with no zone: the owner's exact figures. Days the person picks in the Period dialog (one day, a range, or a quick pick)
 * are their own days, on their browser's clock, sent as UTC instants (useReportScope) that the API uses exactly.
 */
export const PERIOD_PRESETS = [
  { value: "today", label: "Today", longest: 1 },
  { value: "week", label: "Week", longest: 7 },
  { value: "month", label: "Month", longest: 31 },
  { value: "quarter", label: "Quarter", longest: 92 },
  { value: "year", label: "Year", longest: 366 },
] as const;

export type PeriodPreset = (typeof PERIOD_PRESETS)[number]["value"];

/** The switch's presets that can never be longer than a page allows. */
export function presetsWithin(maxDays?: number) {
  return PERIOD_PRESETS.filter((p) => !maxDays || p.longest <= maxDays);
}

const iso = (dt: DateTime) => dt.toISODate() ?? "";
const today = () => businessNow().startOf("day");
/** The person's own today (a pick is theirs). */
const viewerToday = () => DateTime.now().startOf("day");

/** A preset's first and last day ("2026-12-01", "2026-12-14"): from its start to today. */
export function presetRange(preset: PeriodPreset): { from: string; to: string } {
  const t = today();
  return { from: iso(preset === "today" ? t : t.startOf(preset)), to: iso(t) };
}

/** Finished windows, the ones the "so far" switch cannot give: one tap in the Period dialog, on the person's own days. */
export const QUICK_RANGES: { label: string; range: () => { from: string; to: string } }[] = [
  { label: "Yesterday", range: () => ({ from: iso(viewerToday().minus({ days: 1 })), to: iso(viewerToday().minus({ days: 1 })) }) },
  { label: "Last 7 days", range: () => ({ from: iso(viewerToday().minus({ days: 6 })), to: iso(viewerToday()) }) },
  { label: "Last 30 days", range: () => ({ from: iso(viewerToday().minus({ days: 29 })), to: iso(viewerToday()) }) },
  { label: "Last week", range: () => ({ from: iso(viewerToday().minus({ weeks: 1 }).startOf("week")), to: iso(viewerToday().minus({ weeks: 1 }).endOf("week")) }) },
  { label: "Last month", range: () => ({ from: iso(viewerToday().minus({ months: 1 }).startOf("month")), to: iso(viewerToday().minus({ months: 1 }).endOf("month")) }) },
  { label: "Last quarter", range: () => ({ from: iso(viewerToday().minus({ quarters: 1 }).startOf("quarter")), to: iso(viewerToday().minus({ quarters: 1 }).endOf("quarter")) }) },
];

/** How many days a range covers, both ends counted ("2026-12-01" to "2026-12-07": 7). */
export function daysIn(from: string, to: string): number {
  const a = DateTime.fromISO(from);
  const b = DateTime.fromISO(to);
  return a.isValid && b.isValid ? Math.round(b.diff(a, "days").days) + 1 : 0;
}

/** The day `days - 1` after `from`: the last day a range starting then may reach. */
export function lastDayAllowed(from: string, days: number): string {
  return iso(DateTime.fromISO(from).plus({ days: days - 1 }));
}

/** "1 Dec to 14 Dec 2026", "14 Dec 2026": a period in words. */
export function periodLabel(from: string, to: string): string {
  const a = DateTime.fromISO(from);
  const b = DateTime.fromISO(to);
  if (!a.isValid || !b.isValid) return "";
  if (a.hasSame(b, "day")) return b.toFormat("d LLL yyyy");
  return a.hasSame(b, "year") ? `${a.toFormat("d LLL")} to ${b.toFormat("d LLL yyyy")}` : `${a.toFormat("d LLL yyyy")} to ${b.toFormat("d LLL yyyy")}`;
}
