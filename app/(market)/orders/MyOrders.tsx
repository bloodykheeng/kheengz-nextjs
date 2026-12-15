"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { StatusPill } from "@/components/storefront/orders/OrderView";
import PhoneConfirm from "@/components/storefront/orders/PhoneConfirm";
import { useHydrated } from "@/hooks/useHydrated";
import { dateTime, ugx } from "@/lib/format";
import { BuyerApiError, buyerApi, currentBuyerToken, placedHere, setBuyerToken, useBuyerToken } from "@/lib/storefront/buyer";
import { useStoreHref } from "@/lib/storefront/scope";

/** The orders of the phone this browser confirmed, newest first, five at a time. Another phone confirms first. */
export default function MyOrders() {
  const hydrated = useHydrated();
  const href = useStoreHref();
  const token = useBuyerToken();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const orders = useQuery({ queryKey: ["buyer-orders", token, page], queryFn: () => buyerApi.mine(page), enabled: !!token, placeholderData: (previous) => previous });

  if (!hydrated) return <div className="mt-6 h-40 animate-pulse rounded-(--shop-radius) bg-black/5" aria-busy="true" />;

  if (!token) {
    // Orders placed in this browser open with the key it kept (D47); every order of a number needs its code.
    const here = placedHere();
    return (
      <div className="mt-6 space-y-4">
        {here.length > 0 && (
          <section className="space-y-3" aria-labelledby="placed-here">
            <h2 id="placed-here" className="font-bold">Placed on this phone</h2>
            <ul className="space-y-2">
              {here.map((o) => (
                <li key={o.number}>
                  <Link href={href(`/orders/${o.number}`)} className="flex items-center justify-between gap-3 rounded-(--shop-radius) border border-black/10 bg-white p-4 hover:border-(--shop-primary)">
                    <span className="font-mono font-bold">{o.number}</span>
                    <span className="text-sm text-black/55">{dateTime(o.placed_at)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
        <div className="space-y-4 rounded-(--shop-radius) border border-black/10 bg-white p-4 sm:p-5">
          <p className="text-black/70">See every order you placed with your phone number, from any phone: we send a code to prove it is yours. Or <Link href={href("/track")} className="font-semibold text-(--shop-primary) underline">track one order</Link> with its number.</p>
          <PhoneConfirm onConfirmed={(buyer) => queryClient.setQueryData(["buyer", currentBuyerToken()], buyer)} />
        </div>
      </div>
    );
  }

  const meta = orders.data?.meta;
  return (
    <div className="mt-6 space-y-3">
      {orders.isPending ? (
        <div className="h-40 animate-pulse rounded-(--shop-radius) bg-black/5" aria-busy="true" />
      ) : orders.isError ? (
        <div className="rounded-(--shop-radius) border border-red-200 bg-red-50 p-5 text-center text-red-800" role="alert">
          <p className="font-semibold">{orders.error instanceof BuyerApiError ? orders.error.message : "We could not load your orders."}</p>
          <button type="button" onClick={() => void orders.refetch()} className="mt-3 inline-flex min-h-11 items-center rounded-(--shop-radius-control) border border-red-300 bg-white px-4 font-semibold">Try again</button>
        </div>
      ) : orders.data?.data.length === 0 ? (
        <div className="rounded-(--shop-radius) border border-dashed border-black/20 bg-white p-8 text-center">
          <p className="font-semibold">No orders on this phone yet.</p>
          <Link href={href("/")} className="mt-4 inline-flex min-h-12 items-center rounded-(--shop-radius-control) bg-(--shop-primary) px-5 font-bold text-(--shop-on-primary)">Start shopping</Link>
        </div>
      ) : (
        <ul className="space-y-3">
          {orders.data?.data.map((o) => (
            <li key={o.number}>
              <Link href={href(`/orders/${o.number}`)} className="block rounded-(--shop-radius) border border-black/10 bg-white p-4 hover:border-(--shop-primary)">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono font-bold">{o.number}</span>
                  <span className="text-sm text-black/55">{dateTime(o.created_at)}</span>
                </div>
                <p className="mt-1 text-sm text-black/70">{o.parts.map((p) => p.shop.name).join(", ")} · {ugx(o.total)}</p>
                <p className="mt-2 flex flex-wrap gap-1.5">{o.parts.map((p) => <StatusPill key={p.sequence} status={p.status} />)}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {meta && meta.last_page > 1 && (
        <nav className="flex items-center justify-between" aria-label="Pages">
          <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="min-h-11 px-3 font-semibold disabled:text-black/30">Newer</button>
          <span className="text-sm text-black/60">Page {meta.current_page} of {meta.last_page}</span>
          <button type="button" disabled={page >= meta.last_page} onClick={() => setPage((p) => p + 1)} className="min-h-11 px-3 font-semibold disabled:text-black/30">Older</button>
        </nav>
      )}
      <p className="text-center text-sm text-black/60">
        Not your phone? <button type="button" onClick={() => setBuyerToken(null)} className="min-h-11 font-semibold text-(--shop-primary) hover:underline">Use another number</button>
      </p>
    </div>
  );
}
