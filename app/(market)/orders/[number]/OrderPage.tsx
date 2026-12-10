"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import OrderView from "@/components/storefront/orders/OrderView";
import { useHydrated } from "@/hooks/useHydrated";
import { BuyerApiError, buyerApi, useBuyerToken } from "@/lib/storefront/buyer";

/**
 * An order for the buyer who placed it: right after placing (`?placed=1`, with what happens next), or from My orders
 * or the SMS link. It looks again every 30 seconds while open, so a shop confirming shows without a reload. Without
 * the browser's token it points to tracking by phone and number.
 */
export default function OrderPage() {
  const { number } = useParams<{ number: string }>();
  const placed = useSearchParams().get("placed") === "1";
  const hydrated = useHydrated();
  const token = useBuyerToken();
  const queryClient = useQueryClient();
  const order = useQuery({
    queryKey: ["buyer-order", number, token],
    queryFn: () => buyerApi.show(number),
    enabled: !!token,
    retry: false,
    refetchInterval: (q) => (q.state.data?.status === "In progress" ? 30_000 : false),
  });

  if (!hydrated || (token && order.isPending)) return <div className="h-64 animate-pulse rounded-(--shop-radius) bg-black/5" aria-busy="true" />;

  if (!token || !order.data) {
    const notFound = order.error instanceof BuyerApiError && order.error.status === 404;
    return (
      <div className="rounded-(--shop-radius) border border-black/10 bg-white p-6 text-center">
        <p className="text-lg font-semibold">{notFound ? "This order is not on this phone's list." : "Track this order with your phone number."}</p>
        <Link href={`/track?order=${encodeURIComponent(number)}`} className="mt-4 inline-flex min-h-12 items-center rounded-(--shop-radius-control) bg-(--shop-primary) px-5 font-bold text-(--shop-on-primary)">Track order {number}</Link>
      </div>
    );
  }

  const data = order.data;
  return (
    <div className="space-y-5">
      {placed ? (
        <div className="rounded-(--shop-radius) bg-(--shop-primary) p-5 text-(--shop-on-primary)">
          <p className="text-sm font-semibold opacity-85"><span className="pi pi-check-circle mr-2" aria-hidden />Order placed</p>
          <h1 className="shop-heading mt-1 text-2xl font-bold">Thank you, {data.buyer_name.split(" ")[0]}.</h1>
          <p className="mt-2 opacity-90">We sent the details to {data.buyer_phone}. {data.parts.length > 1 ? "Each shop confirms its part" : `${data.parts[0].shop.name} confirms it`} soon, and we SMS you at each step. Keep your number: <span className="font-mono font-bold">{data.number}</span>.</p>
        </div>
      ) : (
        <h1 className="shop-heading text-2xl font-bold">Order {data.number}</h1>
      )}
      <OrderView order={data} onChange={(next) => queryClient.setQueryData(["buyer-order", number, token], next)} />
      <p className="flex flex-wrap justify-center gap-x-6 text-sm">
        <Link href="/orders" className="inline-flex min-h-11 items-center font-semibold text-(--shop-primary) hover:underline">All my orders</Link>
        <Link href="/" className="inline-flex min-h-11 items-center font-semibold text-(--shop-primary) hover:underline">Keep shopping</Link>
      </p>
    </div>
  );
}
