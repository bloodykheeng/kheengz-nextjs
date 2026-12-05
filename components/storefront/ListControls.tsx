"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useAppRouter } from "@/hooks/useAppRouter";
import { SORTS } from "@/services/types/storefront";

/** The address with some query values changed (empty removes them); a new sort or filter starts at page 1. */
function useHref() {
  const pathname = usePathname();
  const params = useSearchParams();
  return (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    const qs = next.toString();
    return qs ? `${pathname}?${qs}` : pathname;
  };
}

export function SortSelect() {
  const router = useAppRouter();
  const params = useSearchParams();
  const href = useHref();
  return (
    <label className="inline-flex items-center gap-2 text-sm text-black/65">
      Sort
      <select
        value={params.get("sort") ?? "newest"}
        onChange={(e) => router.push(href({ sort: e.target.value === "newest" ? null : e.target.value, page: null }), { scroll: false })}
        className="min-h-11 rounded-(--shop-radius-control) border border-black/15 bg-white px-3 text-sm text-black/85"
      >
        {SORTS.map((s) => (
          <option key={s.value} value={s.value}>
            {s.label}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Previous and next, with where the buyer is; plain links, so they work before the page's script loads. */
export function Pager({ current, last }: { current: number; last: number }) {
  const href = useHref();
  if (last <= 1) return null;
  const link = "inline-flex min-h-11 items-center gap-1 rounded-(--shop-radius-control) border border-black/15 px-4 text-sm font-semibold";
  return (
    <nav aria-label="Pages" className="mt-10 flex items-center justify-center gap-3">
      {current > 1 ? (
        <Link href={href({ page: current - 1 === 1 ? null : String(current - 1) })} className={`${link} hover:bg-black/5`}>
          <span className="pi pi-chevron-left text-xs" aria-hidden /> Previous
        </Link>
      ) : (
        <span className={`${link} text-black/30`} aria-disabled>
          <span className="pi pi-chevron-left text-xs" aria-hidden /> Previous
        </span>
      )}
      <span className="text-sm text-black/60">
        Page {current} of {last}
      </span>
      {current < last ? (
        <Link href={href({ page: String(current + 1) })} className={`${link} hover:bg-black/5`}>
          Next <span className="pi pi-chevron-right text-xs" aria-hidden />
        </Link>
      ) : (
        <span className={`${link} text-black/30`} aria-disabled>
          Next <span className="pi pi-chevron-right text-xs" aria-hidden />
        </span>
      )}
    </nav>
  );
}
