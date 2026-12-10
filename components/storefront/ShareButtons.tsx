"use client";

import { useState, useSyncExternalStore } from "react";
import { whatsAppUrl } from "@/lib/storefront/links";

const noSubscription = () => () => {};

/** The link with where it was shared, so an order placed from it says how the buyer came (D29, VisitSource). */
function tagged(url: string, source: string): string {
  return `${url}${url.includes("?") ? "&" : "?"}source=${source}`;
}

/**
 * Share a product (D21): the phone's own share sheet where there is one, WhatsApp, and copy the link. The link is
 * the shop's own address (lib/storefront/links.ts shopUrl), tagged with where it went.
 */
export default function ShareButtons({ url, title }: { url: string; title: string }) {
  // Known only in the browser: false on the server and while hydrating, so both renders match, then the truth.
  const canShare = useSyncExternalStore(noSubscription, () => typeof navigator.share === "function", () => false);
  const [copy, setCopy] = useState<"idle" | "copied" | "manual">("idle");

  const button = "inline-flex min-h-11 items-center gap-2 rounded-(--shop-radius-control) border border-black/15 px-3 text-sm font-medium text-black/75 hover:bg-black/5";

  const share = async () => {
    try {
      await navigator.share({ title, url: tagged(url, "share") });
    } catch {
      // The buyer closed the sheet: nothing to do.
    }
  };
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(tagged(url, "link"));
      setCopy("copied");
      window.setTimeout(() => setCopy("idle"), 2500);
    } catch {
      // No clipboard (an old browser, or not allowed): show the link to copy by hand.
      setCopy("manual");
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {canShare && (
          <button type="button" onClick={share} className={button}>
            <span className="pi pi-share-alt" aria-hidden /> Share
          </button>
        )}
        <a href={whatsAppUrl("", `${title}: ${tagged(url, "whatsapp")}`)} target="_blank" rel="noopener noreferrer" className={button}>
          <span className="pi pi-whatsapp" aria-hidden /> Send on WhatsApp
        </a>
        <button type="button" onClick={copyLink} className={button}>
          <span className={`pi ${copy === "copied" ? "pi-check" : "pi-link"}`} aria-hidden /> {copy === "copied" ? "Link copied" : "Copy link"}
        </button>
      </div>
      {copy === "manual" && (
        <input readOnly value={tagged(url, "link")} onFocus={(e) => e.currentTarget.select()} aria-label="Link to this product" className="min-h-11 w-full rounded-(--shop-radius-control) border border-black/15 px-3 text-sm" autoFocus />
      )}
    </div>
  );
}
