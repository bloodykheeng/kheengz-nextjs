"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import OrderView from "@/components/storefront/orders/OrderView";
import { BuyerApiError, buyerApi } from "@/lib/storefront/buyer";
import type { BuyerOrder } from "@/services/types/orders";

const field = "min-h-12 w-full rounded-(--shop-radius-control) border border-black/15 bg-white px-3 text-base outline-none focus:border-(--shop-primary) focus:ring-2 focus:ring-(--shop-primary)/25";

/** Anyone with the phone and the order number sees where it is; the address stays out (docs/orders.md). */
export default function TrackOrder() {
  const [number, setNumber] = useState(useSearchParams().get("order") ?? "");
  const [phone, setPhone] = useState("");
  const [order, setOrder] = useState<BuyerOrder | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const track = async () => {
    setBusy(true);
    setError(null);
    try {
      setOrder(await buyerApi.track(phone, number.trim()));
    } catch (e) {
      setOrder(null);
      setError(e instanceof BuyerApiError ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-6 space-y-5">
      <form noValidate onSubmit={(e) => { e.preventDefault(); void track(); }} className="grid gap-3 rounded-(--shop-radius) border border-black/10 bg-white p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end sm:p-5">
        <label className="block text-sm font-semibold">Order number
          <input value={number} onChange={(e) => setNumber(e.target.value.toUpperCase())} placeholder="Enter the order number" maxLength={20} className={`${field} mt-1 font-mono font-normal`} />
        </label>
        <label className="block text-sm font-semibold">Phone number used
          <input type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Enter the phone number you ordered with" className={`${field} mt-1 font-normal`} />
        </label>
        <button type="submit" disabled={busy || number.trim().length < 5 || phone.replace(/\D/g, "").length < 9}
          className="min-h-12 rounded-(--shop-radius-control) bg-(--shop-primary) px-5 font-bold text-(--shop-on-primary) disabled:opacity-60">{busy ? "Looking..." : "Track"}</button>
        {error && <p className="text-sm text-red-700 sm:col-span-3" role="alert">{error}</p>}
      </form>
      {order && <OrderView order={order} />}
    </div>
  );
}
