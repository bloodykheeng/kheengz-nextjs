/**
 * How the platform writes money, dates and names on screen.
 *
 * Money is whole Ugandan shillings: never decimals. Dates are stored in UTC
 * and shown in the viewer's own clock, which for nearly everyone is Kampala.
 * The business's days (a dashboard's "today" and "this month", the days sent to the API) are on the business's zone,
 * the API's BUSINESS_TIMEZONE, wherever the page is opened (coding-notes dates-and-timezones §1).
 */

import { DateTime, IANAZone } from "luxon";

/**
 * The business's zone as the API last told it (`business_timezone` in `auth/profile`), set by AuthContext before any
 * dashboard page renders. Never written here: the server's setting is the one copy (MRDRS's note, 16 Dec 2026).
 */
let businessZone: string | null = null;

/** Takes the zone the API sent; a missing or unknown one leaves the viewer's own clock in charge. */
export function setBusinessTimezone(zone: string | null | undefined) {
  businessZone = zone && IANAZone.isValidZone(zone) ? zone : null;
}

/**
 * Now on the business's clock: its today, its week, its month. Until the API has said the zone (or if it sent one
 * this browser does not know), the viewer's own clock: never a fixed offset.
 */
export const businessNow = () => (businessZone ? DateTime.now().setZone(businessZone) : DateTime.now());

const ugxFormatter = new Intl.NumberFormat("en-UG", { maximumFractionDigits: 0 });

/** `250000` to `UGX 250,000`. */
export function ugx(amount: number | null | undefined): string {
  return `UGX ${ugxFormatter.format(Math.round(amount ?? 0))}`;
}

/** `250000` to `250,000`, for inputs and tight table cells. */
export function num(amount: number | null | undefined): string {
  return ugxFormatter.format(Math.round(amount ?? 0));
}

/** `1250000` to `UGX 1.25M`, for chart axes and stat tiles. */
export function ugxShort(amount: number | null | undefined): string {
  const n = amount ?? 0;
  if (n >= 1_000_000_000) return `UGX ${(n / 1_000_000_000).toFixed(1).replace(/\.0$/, "")}B`;
  if (n >= 1_000_000) return `UGX ${(n / 1_000_000).toFixed(2).replace(/\.?0+$/, "")}M`;
  if (n >= 10_000) return `UGX ${Math.round(n / 1000)}K`;
  return ugx(n);
}

/** Saturday, 12 December 2026, on the viewer's clock (no zone is forced in the web app: coding-notes dates §1). */
export function longDate(iso: string | null | undefined): string {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

/** 12 Dec 2026 */
export function shortDate(iso: string | null | undefined): string {
  if (!iso) return "-";
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

/**
 * `21/11/2026 9:05 AM`: the house format for a moment (coding-notes navigation note, rule 12: 12-hour clock,
 * day first), on **the viewer's own clock**, never a forced zone (the owner's rule, 29 Nov 2026,
 * coding-notes dates-and-timezones §1: what a person sees is in their local time; "a day" for figures is worked out
 * on the API in its business zone). Shown only on data fetched in the browser, so it reads the browser's zone.
 */
export function dateTime(iso: string | null | undefined): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  const parts = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "2-digit", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true }).formatToParts(d);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? "";
  return `${part("day")}/${part("month")}/${part("year")} ${part("hour")}:${part("minute")} ${part("dayPeriod").toUpperCase()}`;
}

/** 2:00 PM */
export function timeOfDay(iso: string | null | undefined): string {
  if (!iso) return "";
  return new Date(iso).toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit", hour12: true });
}

/** "3 minutes ago", "yesterday", "12 Dec". */
export function timeAgo(iso: string | null | undefined): string {
  if (!iso) return "";
  const seconds = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 45) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.round(hours / 24);
  if (days === 1) return "yesterday";
  if (days < 7) return `${days} days ago`;
  return shortDate(iso);
}

/** Days until a date; negative once it has passed. */
export function daysUntil(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const ms = new Date(iso).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0);
  return Math.round(ms / 86_400_000);
}

/**
 * A business day ("2019-03-01", D42) and the Date a date picker shows for it, both on the calendar alone: the
 * picker's local midnight of that day, and back from the day the person picked. No clock or zone moves it.
 */
export function dayToDate(day: string | null | undefined): Date | null {
  const m = day ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(day) : null;
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
}

export function dateToDay(date: Date | null | undefined): string | null {
  if (!date) return null;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** "2019-03-01" to "1 March 2019", the day as written, whatever the viewer's zone. */
export function dayLong(day: string | null | undefined): string {
  const date = dayToDate(day);
  return date ? date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : "";
}

/**
 * A place's level and where it is, without repeating its name: "Ntinda" labelled "Ntinda, Nakawa division, Kampala"
 * reads "Parish in Nakawa division, Kampala". A country (nothing above it) reads just its level.
 */
export function placeWhere(place: { name: string; level: string; label?: string | null }): string {
  const label = place.label ?? "";
  const above = label.startsWith(`${place.name}, `) ? label.slice(place.name.length + 2) : "";
  return above ? `${place.level} in ${above}` : place.level;
}

/** "Aisha Namutebi" to "AN". */
export function initials(name: string | null | undefined): string {
  return (name ?? "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

/** Percentage of a target reached, 0 to 100, one decimal. */
export function percent(part: number, whole: number): number {
  if (!whole) return 0;
  return Math.min(100, Math.round((part / whole) * 1000) / 10);
}

/** `0772123456` to `0772 123 456` as the buyer types. */
export function formatPhoneInput(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 12);
  if (digits.startsWith("256")) return digits;
  return digits.replace(/^(\d{4})(\d{0,3})(\d{0,3}).*/, (_, a, b, c) => [a, b, c].filter(Boolean).join(" "));
}

/** The network a Ugandan number most likely belongs to, from its prefix. */
export function guessNetwork(phone: string): "MTN" | "Airtel" | null {
  const digits = phone.replace(/\D/g, "");
  const local = digits.startsWith("256") ? digits.slice(3) : digits.startsWith("0") ? digits.slice(1) : digits;
  const prefix = local.slice(0, 2);
  if (["76", "77", "78", "79"].includes(prefix)) return "MTN";
  if (["70", "74", "75"].includes(prefix)) return "Airtel";
  return null;
}

/** Whether the buyer typed an MTN or Airtel Uganda mobile. */
export function isUgandanMobile(phone: string): boolean {
  const digits = phone.replace(/\D/g, "");
  const local = digits.startsWith("256") ? digits.slice(3) : digits.startsWith("0") ? digits.slice(1) : digits;
  return /^7\d{8}$/.test(local);
}
