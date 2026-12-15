"use client";

import { useState } from "react";
import { BuyerApiError, buyerApi } from "@/lib/storefront/buyer";
import type { BuyerProfile, PhoneCode } from "@/services/types/orders";

const input = "min-h-12 w-full rounded-(--shop-radius-control) border border-black/15 bg-white px-3 text-base outline-none focus:border-(--shop-primary) focus:ring-2 focus:ring-(--shop-primary)/25";
const primary = "inline-flex min-h-12 shrink-0 items-center whitespace-nowrap justify-center rounded-(--shop-radius-control) bg-(--shop-primary) px-5 font-bold text-(--shop-on-primary) hover:bg-(--shop-primary-dark) disabled:opacity-60";

/**
 * Proving the phone once (D40): the number, a 6-digit code by SMS, done. The browser then keeps the buyer token for
 * 90 days (lib/storefront/buyer.ts), so a buyer who comes back goes straight to their details.
 */
export default function PhoneConfirm({ onConfirmed }: { onConfirmed: (buyer: BuyerProfile) => void }) {
  const [phone, setPhone] = useState("");
  const [sent, setSent] = useState<PhoneCode | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await work();
    } catch (e) {
      setError(e instanceof BuyerApiError ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  };

  if (!sent) {
    return (
      <form noValidate onSubmit={(e) => { e.preventDefault(); void run(async () => { setSent(await buyerApi.startCode(phone)); }); }} className="space-y-3">
        <label className="block text-sm font-semibold" htmlFor="buyer-phone">Your phone number</label>
        <p className="text-sm text-black/60">We send a code to check it, once. The shop calls this number about your order.</p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input id="buyer-phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="Enter your phone number" value={phone} onChange={(e) => setPhone(e.target.value)} className={input} aria-invalid={!!error} aria-describedby={error ? "phone-error" : undefined} />
          <button type="submit" disabled={busy || phone.replace(/\D/g, "").length < 9} className={primary}>{busy ? "Sending..." : "Send code"}</button>
        </div>
        {error && <p id="phone-error" className="text-sm text-red-700" role="alert">{error}</p>}
      </form>
    );
  }

  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); void run(async () => { onConfirmed(await buyerApi.confirmCode(sent.token, code)); }); }} className="space-y-3">
      <label className="block text-sm font-semibold" htmlFor="buyer-code">Enter the code we sent to {sent.sent_to}</label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input id="buyer-code" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="Enter the 6-digit code" value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} className={`${input} tracking-[0.3em]`} aria-invalid={!!error} autoFocus />
        <button type="submit" disabled={busy || code.length !== 6} className={primary}>{busy ? "Checking..." : "Confirm"}</button>
      </div>
      {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
      {notice && <p className="text-sm text-emerald-700" role="status">{notice}</p>}
      <p className="flex flex-wrap gap-x-4 text-sm">
        <button type="button" disabled={busy} className="min-h-11 font-semibold text-(--shop-primary) hover:underline"
          onClick={() => void run(async () => { setSent(await buyerApi.resendCode(sent.token)); setCode(""); setNotice("A new code is on its way."); })}>
          Send a new code
        </button>
        <button type="button" disabled={busy} className="min-h-11 font-semibold text-black/60 hover:underline" onClick={() => { setSent(null); setCode(""); setError(null); }}>
          Change number
        </button>
      </p>
    </form>
  );
}
