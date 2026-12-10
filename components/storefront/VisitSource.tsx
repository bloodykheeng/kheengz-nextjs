"use client";

import { useEffect } from "react";

const KEY = "kheengz-source";

/**
 * Remembers how this visit arrived (D29): a shared link carries `?source=whatsapp` (tiktok, facebook, qr), and the
 * order placed later in the visit says so. Kept for the browser tab only. Draws nothing.
 */
export default function VisitSource() {
  useEffect(() => {
    const source = new URLSearchParams(window.location.search).get("source");
    if (source) {
      try {
        window.sessionStorage.setItem(KEY, source.slice(0, 40));
      } catch {
        // Blocked storage: the order goes without it.
      }
    }
  }, []);
  return null;
}

export function visitSource(): string | null {
  try {
    return window.sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
}
