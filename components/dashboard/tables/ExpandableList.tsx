"use client";

import React, { useState } from "react";

/**
 * A long list in a table cell: the first few as chips, then "+9 more" to open the rest in place and "Show less" to
 * fold it again (dashboard-patterns §26). Keeps one row from stretching its column, like Colour's 13 choices did.
 */
export default function ExpandableList({ items, shown = 4, label }: {
  items: string[];
  /** How many show while folded. */
  shown?: number;
  /** What the items are, for the button's name: "choices of Colour". */
  label: string;
}) {
  const [open, setOpen] = useState(false);
  if (items.length === 0) return <span className="text-sm text-(--text-muted)">None</span>;
  const hidden = items.length - shown;
  const visible = open || hidden <= 0 ? items : items.slice(0, shown);

  return (
    <span className="flex max-w-md flex-wrap items-center gap-1">
      {visible.map((item, i) => (
        <span key={`${item}-${i}`} className="rounded-full border border-(--border-color) bg-(--bg-muted) px-2 py-0.5 text-xs text-(--text-secondary)">{item}</span>
      ))}
      {hidden > 0 && (
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={open ? `Show fewer ${label}` : `Show all ${items.length} ${label}`}
          className="rounded-full px-2 py-0.5 text-xs font-semibold text-(--brand-ink) hover:bg-(--brand-light) focus-visible:outline-2 focus-visible:outline-(--brand)">
          {open ? "Show less" : `+${hidden} more`}
        </button>
      )}
    </span>
  );
}
