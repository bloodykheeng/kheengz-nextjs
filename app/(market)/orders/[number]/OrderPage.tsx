"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import OrderView from "@/components/storefront/orders/OrderView";
import { useHydrated } from "@/hooks/useHydrated";
import { ugandanLocal } from "@/lib/phone";
import { BuyerApiError, buyerApi, placedHere, useBuyerToken } from "@/lib/storefront/buyer";
import { useStoreHref } from "@/lib/storefront/scope";

/**
 * An order for the buyer who placed it: right after placing (`?placed=1`, with what happens next), or from My orders
 * or the SMS link. It looks again every 30 seconds while open, so a shop confirming shows without a reload, and every
 * 3 seconds while a payment prompt is out. Without
 * the browser's token it points to tracking by phone and number.
 */
export default function OrderPage() {
  const { number } = useParams<{ number: string }>();
  const placed = useSearchParams().get("placed") === "1";
  const hydrated = useHydrated();
  const href = useStoreHref();
  const buyerToken = useBuyerToken();
  // The phone's code (D40), or the key this browser kept when it placed this order without one (D47).
  const token = hydrated && (!!buyerToken || placedHere().some((o) => o.number === number));
  const queryClient = useQueryClient();
  const order = useQuery({
    queryKey: ["buyer-order", number, buyerToken],
    queryFn: () => buyerApi.show(number),
    enabled: !!token,
    retry: false,
    // Every 3 seconds while a payment prompt is out (it lands on its own), every 30 while a shop works on it.
    refetchInterval: (q) => (q.state.data?.payment?.status === "Pending" && (q.state.data?.to_pay_online ?? 0) > 0 ? 3_000 : q.state.data?.status === "In progress" || q.state.data?.status === "Awaiting payment" ? 30_000 : false),
  });

  if (!hydrated || (token && order.isPending)) return <div className="h-64 animate-pulse rounded-(--shop-radius) bg-black/5" aria-busy="true" />;

  const status = order.error instanceof BuyerApiError ? order.error.status : null;
  // No answer at all (offline, the API down, 5xx): say so and offer again, never "track it" as if it were not theirs.
  if (token && order.isError && status !== 404 && status !== 401 && status !== 403) {
    return (
      <div className="rounded-(--shop-radius) border border-red-200 bg-red-50 p-6 text-center text-red-800" role="alert">
        <p className="text-lg font-semibold">{order.error instanceof BuyerApiError ? order.error.message : "We could not load this order."}</p>
        <button type="button" onClick={() => void order.refetch()} className="mt-4 inline-flex min-h-12 items-center rounded-(--shop-radius-control) border border-red-300 bg-white px-5 font-bold">Try again</button>
      </div>
    );
  }

  if (!token || !order.data) {
    const notFound = status === 404;
    return (
      <div className="rounded-(--shop-radius) border border-black/10 bg-white p-6 text-center">
        <p className="text-lg font-semibold">{notFound ? "This order is not on this phone's list." : "Track this order with your phone number."}</p>
        <Link href={href(`/track?order=${encodeURIComponent(number)}`)} className="mt-4 inline-flex min-h-12 items-center rounded-(--shop-radius-control) bg-(--shop-primary) px-5 font-bold text-(--shop-on-primary)">Track order {number}</Link>
      </div>
    );
  }

  const data = order.data;
  return (
    <div className="space-y-5">
      {placed && data.to_pay_online > 0 ? (
        <h1 className="shop-heading text-2xl font-bold">One step left: pay for order {data.number}</h1>
      ) : placed ? (
        <div className="rounded-(--shop-radius) bg-(--shop-primary) p-5 text-(--shop-on-primary)">
          <p className="text-sm font-semibold opacity-85"><span className="pi pi-check-circle mr-2" aria-hidden />Order placed</p>
          <h1 className="shop-heading mt-1 text-2xl font-bold">Thank you, {data.buyer_name.split(" ")[0]}.</h1>
          <p className="mt-2 opacity-90">We sent the details to {ugandanLocal(data.buyer_phone) || data.buyer_phone}. {data.parts.length > 1 ? "Each shop confirms its part" : `${data.parts[0].shop.name} confirms it`} soon, and we SMS you at each step. Keep your number: <span className="font-mono font-bold">{data.number}</span>.</p>
        </div>
      ) : (
        <h1 className="shop-heading text-2xl font-bold">Order {data.number}</h1>
      )}
      <OrderView order={data} onChange={(next) => queryClient.setQueryData(["buyer-order", number, token], next)} />
      <p className="flex flex-wrap justify-center gap-x-6 text-sm">
        <Link href={href("/orders")} className="inline-flex min-h-11 items-center font-semibold text-(--shop-primary) hover:underline">All my orders</Link>
        <Link href={href("/")} className="inline-flex min-h-11 items-center font-semibold text-(--shop-primary) hover:underline">Keep shopping</Link>
      </p>
    </div>
  );
}
