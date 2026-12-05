"use client";

import { useEffect, useState } from "react";

function left(endsAt: string): string | null {
  const ms = new Date(endsAt).getTime() - Date.now();
  if (ms <= 0) return null;
  const d = Math.floor(ms / 86_400_000);
  const h = Math.floor((ms % 86_400_000) / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  return d > 0 ? `${d}d ${h}h ${m}m` : `${h}h ${m}m ${String(s).padStart(2, "0")}s`;
}

/**
 * Time left on a promotion. Drawn only in the browser (the server's clock would not match the buyer's by the time
 * the page arrives), so nothing shows until it starts ticking.
 */
export default function Countdown({ endsAt }: { endsAt: string }) {
  const [text, setText] = useState<string | null>(null);
  useEffect(() => {
    const tick = () => setText(left(endsAt));
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [endsAt]);

  if (!text) return null;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-black/20 px-3 py-1 text-sm font-semibold tabular-nums" role="timer">
      <span className="pi pi-clock text-xs" aria-hidden /> Ends in {text}
    </span>
  );
}
