"use client";

import React, { useRef } from "react";
import { OverlayPanel } from "primereact/overlaypanel";

const TERMS = [
  { term: "On hand", meaning: "Every piece in your shop right now, counting the ones already promised to buyers. It goes up when you add stock, and down when an order is handed over or you record damage." },
  { term: "Reserved", meaning: "Pieces held for orders that are placed but not yet handed over. They are still in your shop, but no one else can buy them. If the order is cancelled, they become available again." },
  { term: "Available", meaning: "What you can still sell: on hand minus reserved. Buyers can order only these. At none, the product shows as out of stock." },
];

/**
 * What On hand, Reserved and Available mean, opened from a small (i) (bloodykheeng, 15 Dec 2026: "the help should
 * explain better"). A click, not a hover, so it works on a phone too. The same words as the phone app.
 */
export default function StockTermsHelp({ example }: { example?: { onHand: number; reserved: number; unit: string } }) {
  const panel = useRef<OverlayPanel>(null);
  return (
    <>
      <button type="button" onClick={(e) => panel.current?.toggle(e)} className="inline-flex h-8 w-8 items-center justify-center rounded-full text-(--text-muted) hover:bg-(--surface-hover) hover:text-(--text-primary)" aria-label="What on hand, reserved and available mean">
        <span className="pi pi-info-circle" aria-hidden />
      </button>
      <OverlayPanel ref={panel} style={{ width: "min(24rem, 92vw)" }}>
        <dl className="space-y-3 text-sm">
          {TERMS.map((t) => (
            <div key={t.term}>
              <dt className="font-semibold text-(--text-primary)">{t.term}</dt>
              <dd className="text-(--text-secondary)">{t.meaning}</dd>
            </div>
          ))}
          <div className="rounded-lg bg-(--surface-ground) p-2 text-(--text-primary)">
            {example
              ? `Here: ${example.onHand} on hand − ${example.reserved} reserved = ${Math.max(0, example.onHand - example.reserved)} ${example.unit} available.`
              : "For example: 24 on hand − 4 reserved = 20 available."}
          </div>
        </dl>
      </OverlayPanel>
    </>
  );
}
