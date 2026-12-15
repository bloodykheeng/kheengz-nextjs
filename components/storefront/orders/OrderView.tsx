"use client";

import { useState } from "react";
import type { Gateway } from "@/services/types/money";
import Image from "next/image";
import { ZoomablePhoto } from "@/components/common/PhotoLightbox";
import Link from "next/link";
import { dateTime, ugx } from "@/lib/format";
import { ugandanLocal } from "@/lib/phone";
import { BuyerApiError, buyerApi } from "@/lib/storefront/buyer";
import { productPath } from "@/lib/storefront/links";
import { OPEN_STATUSES, type BuyerOrder, type OrderPart, type ShopOrderStatus } from "@/services/types/orders";

const STATUS_STYLE: Record<ShopOrderStatus, string> = {
  "Awaiting payment": "bg-amber-100 text-amber-900",
  Placed: "bg-amber-100 text-amber-900",
  Confirmed: "bg-sky-100 text-sky-900",
  Packed: "bg-sky-100 text-sky-900",
  "Out for delivery": "bg-indigo-100 text-indigo-900",
  "Ready for collection": "bg-indigo-100 text-indigo-900",
  Delivered: "bg-emerald-100 text-emerald-900",
  Collected: "bg-emerald-100 text-emerald-900",
  Cancelled: "bg-black/10 text-black/70",
  Returned: "bg-black/10 text-black/70",
};

/** What a step means to the buyer, in one line. */
function nowLine(part: OrderPart): string {
  switch (part.status) {
    case "Awaiting payment":
      return "Waiting for your payment. The shop gets the order once it is paid.";
    case "Placed":
      return `Waiting for ${part.shop.name} to confirm.`;
    case "Confirmed":
    case "Packed":
      return part.fulfilment === "Delivery" ? `${part.shop.name} is getting it ready.${part.usual_time ? ` Usually arrives: ${part.usual_time.toLowerCase()}.` : ""}` : `${part.shop.name} is getting it ready. We will SMS you when you can collect.`;
    case "Out for delivery":
      return "On its way to you.";
    case "Ready for collection":
      return "Ready. Collect it from the shop.";
    case "Delivered":
      return "Delivered. Thank you for buying.";
    case "Collected":
      return "Collected. Thank you for buying.";
    case "Cancelled":
      return part.paid_at ? "Cancelled. You paid for it, so it is refunded." : "Cancelled. Nothing to pay.";
    case "Returned":
      return part.paid_at ? "Came back to the shop. You paid for it, so it is refunded." : "Came back to the shop.";
  }
}

export function StatusPill({ status }: { status: ShopOrderStatus | string }) {
  return <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-bold ${STATUS_STYLE[status as ShopOrderStatus] ?? "bg-black/10 text-black/70"}`}>{status}</span>;
}

/**
 * An order as its buyer sees it: each shop's part with where it is, who brings it or where to collect it, its items
 * and its steps. A part the shop has not confirmed may be cancelled here when the buyer's token reads it (`full`).
 */
const STOPPED: ShopOrderStatus[] = ["Cancelled", "Returned"];

/** The order's totals over the parts still going ahead: a cancelled shop's items are not to be paid for. */
function Summary({ order }: { order: BuyerOrder }) {
  const live = order.parts.filter((p) => !STOPPED.includes(p.status));
  if (live.length === 0) {
    return <p className="rounded-(--shop-radius) border border-black/10 bg-white p-4 text-sm font-medium sm:p-5">This order is cancelled. Nothing to pay.</p>;
  }
  const items = live.reduce((sum, p) => sum + p.items_total, 0);
  const delivery = live.reduce((sum, p) => sum + p.delivery_fee, 0);

  return (
    <div className="rounded-(--shop-radius) border border-black/10 bg-white p-4 text-sm sm:p-5">
      <div className="flex justify-between"><span>Items</span><span>{ugx(items)}</span></div>
      <div className="mt-1 flex justify-between"><span>Delivery</span><span>{delivery ? ugx(delivery) : "Free"}</span></div>
      <div className="mt-2 flex justify-between border-t border-black/10 pt-2 text-base font-bold"><span>Total</span><span>{ugx(items + delivery)}</span></div>
      {live.length < order.parts.length && <p className="mt-2 text-black/60">Cancelled items are left out.</p>}
      {live.some((p) => p.payment_method === "Pay on delivery" && OPEN_STATUSES.includes(p.status)) && (
        <p className="mt-2 text-black/60">Pay each shop when you get your things: cash or Mobile Money to the rider, or at the shop.</p>
      )}
    </div>
  );
}

/** What the part's total means now: to pay, paid, or nothing to pay. */
function paymentLine(part: OrderPart): string {
  if (part.refund_due > 0) return part.refunded_at ? "Refunded" : "To refund to you";
  if (part.status === "Cancelled" || part.status === "Returned") return "Total (nothing to pay)";
  if (part.payment_method !== "Pay on delivery") return part.paid_at ? `Paid by ${part.payment_method}` : `To pay by ${part.payment_method}`;
  if (part.status === "Delivered" || part.status === "Collected") return "Paid";
  return part.fulfilment === "Delivery" ? "Pay on delivery" : "Pay when you collect";
}

export default function OrderView({ order, onChange }: { order: BuyerOrder; onChange?: (order: BuyerOrder) => void }) {
  return (
    <div className="space-y-5">
      {order.to_pay_online > 0 && onChange && <PayPanel order={order} onChange={onChange} />}
      {order.to_pay_online > 0 && !onChange && (
        <p className="rounded-(--shop-radius) border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{ugx(order.to_pay_online)} is waiting to be paid. Open the order from the phone that placed it to pay.</p>
      )}
      <div className="rounded-(--shop-radius) border border-black/10 bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-sm text-black/60">Order <span className="font-mono font-bold text-black/85">{order.number}</span></p>
          <p className="text-sm text-black/60">{dateTime(order.created_at)}</p>
        </div>
        <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          <div><dt className="text-black/55">For</dt><dd className="font-medium">{order.buyer_name}, {ugandanLocal(order.buyer_phone) || order.buyer_phone}</dd></div>
          {order.delivery_area_name && (
            <div><dt className="text-black/55">Deliver to</dt><dd className="font-medium">{[order.street, order.delivery_area_name].filter(Boolean).join(", ")}</dd>{order.directions && <dd className="text-black/60">{order.directions}</dd>}</div>
          )}
        </dl>
      </div>

      {order.parts.map((part) => <Part key={part.sequence} order={order} part={part} onChange={onChange} />)}

      <Summary order={order} />
    </div>
  );
}

function Part({ order, part, onChange }: { order: BuyerOrder; part: OrderPart; onChange?: (order: BuyerOrder) => void }) {
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cancel = async () => {
    setBusy(true);
    setError(null);
    try {
      onChange?.(await buyerApi.cancel(order.number, part.sequence, reason.trim() || null));
      setCancelling(false);
    } catch (e) {
      setError(e instanceof BuyerApiError ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="overflow-hidden rounded-(--shop-radius) border border-black/10 bg-white" aria-labelledby={`part-${part.sequence}`}>
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-black/10 px-4 py-3 sm:px-5" style={{ borderTop: `4px solid ${part.shop.primary}` }}>
        <div>
          <h2 id={`part-${part.sequence}`} className="font-bold">{part.shop.name}</h2>
          <p className="font-mono text-xs text-black/55">{part.reference}</p>
        </div>
        <StatusPill status={part.status} />
      </header>
      <div className="space-y-4 px-4 py-4 sm:px-5">
        <p className="font-medium">{nowLine(part)}</p>

        {part.rider && (
          <p className="rounded-(--shop-radius-control) bg-indigo-50 p-3 text-sm">
            <span className="font-semibold">{part.rider.name}</span> is bringing it.{" "}
            <a href={`tel:${part.rider.phone}`} className="font-semibold text-indigo-800 underline">Call {ugandanLocal(part.rider.phone) || part.rider.phone}</a>
          </p>
        )}
        {part.collect_from && (
          <div className="rounded-(--shop-radius-control) bg-black/[.03] p-3 text-sm">
            <p className="font-semibold">Collect from {part.collect_from.name}</p>
            <p>{part.collect_from.address}, {part.collect_from.area}</p>
            {part.collect_from.opening_hours && <p className="text-black/60">{part.collect_from.opening_hours}</p>}
          </div>
        )}

        <ul className="divide-y divide-black/5">
          {part.items.map((item) => (
            <li key={item.id} className="flex gap-3 py-2.5">
              <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-(--shop-radius-control) bg-black/5">
                {item.photo_url && <ZoomablePhoto photos={[{ src: item.photo_url }]} label="See the photo" className="absolute inset-0"><Image src={item.photo_url} alt="" fill sizes="56px" className="object-cover" /></ZoomablePhoto>}
              </div>
              <div className="min-w-0 flex-1 text-sm">
                {item.product_slug ? <Link href={productPath(part.shop.slug, item.product_slug)} className="font-semibold hover:underline">{item.product_name}</Link> : <p className="font-semibold">{item.product_name}</p>}
                {item.variant_label && <p className="text-black/60">{item.variant_label}</p>}
                <p className="text-black/60">{item.quantity} {Number(item.quantity) === 1 ? item.unit_name : item.unit_plural} x {ugx(item.unit_price)}</p>
              </div>
              <p className="text-sm font-semibold">{ugx(item.line_total)}</p>
            </li>
          ))}
        </ul>

        <div className="text-sm">
          <div className="flex justify-between"><span className="text-black/60">{part.fulfilment === "Delivery" ? "Delivery" : "Collect from the shop"}</span><span>{part.fulfilment === "Delivery" ? ugx(part.delivery_fee) : "Free"}</span></div>
          <div className="mt-1 flex justify-between font-bold"><span>{paymentLine(part)}</span><span>{ugx(part.total)}</span></div>
        </div>

        <ol className="space-y-1.5 border-l-2 border-black/10 pl-4 text-sm" aria-label="Steps">
          {part.steps.map((step, i) => (
            <li key={`${step.status}-${i}`}>
              <span className="font-medium">{step.status}</span> <span className="text-black/55">{dateTime(step.at)}</span>
              {step.reason && <span className="block text-black/60">{step.reason}</span>}
            </li>
          ))}
        </ol>

        <p className="flex flex-wrap gap-x-4 text-sm">
          <a href={`tel:${part.shop.phone}`} className="inline-flex min-h-11 items-center gap-2 font-semibold text-(--shop-primary) hover:underline"><span className="pi pi-phone" aria-hidden /> Call {part.shop.name}</a>
          {part.can_cancel && !cancelling && onChange && (
            <button type="button" onClick={() => setCancelling(true)} className="min-h-11 font-semibold text-red-700 hover:underline">{order.parts.length === 1 ? "Cancel this order" : `Cancel the ${part.shop.name} items`}</button>
          )}
        </p>
        {cancelling && (
          <div className="space-y-2 rounded-(--shop-radius-control) border border-red-200 bg-red-50 p-3">
            <label htmlFor={`reason-${part.sequence}`} className="block text-sm font-semibold">Cancel {part.reference}? Tell {part.shop.name} why (optional).</label>
            <input id={`reason-${part.sequence}`} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} className="min-h-11 w-full rounded-(--shop-radius-control) border border-black/15 bg-white px-3" />
            {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
            <div className="flex gap-2">
              <button type="button" disabled={busy} onClick={() => void cancel()} className="ink-fixed min-h-11 rounded-(--shop-radius-control) bg-red-700 px-4 font-bold text-white disabled:opacity-60">{busy ? "Cancelling..." : "Yes, cancel it"}</button>
              <button type="button" disabled={busy} onClick={() => setCancelling(false)} className="min-h-11 px-4 font-semibold">Keep it</button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

/**
 * Paying what is still awaiting payment (D41): the prompt on its way (with Approve and Decline in test mode), the card
 * page, or why it did not go through and a way to try again, by another wallet or number. The order page looks again
 * every few seconds while a prompt is out.
 */
function PayPanel({ order, onChange }: { order: BuyerOrder; onChange: (order: BuyerOrder) => void }) {
  const payment = order.payment ?? null;
  const method = order.parts.find((p) => p.status === "Awaiting payment")?.payment_method ?? "Mobile Money";
  const gateways = order.pay_gateways;
  const [gateway, setGateway] = useState<Gateway>(payment && gateways.includes(payment.gateway) ? payment.gateway : (gateways[0] ?? "MarzPay"));
  const [phone, setPhone] = useState("");
  const [retrying, setRetrying] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const waiting = payment?.status === "Pending" && !retrying;

  const run = async (action: () => Promise<BuyerOrder>) => {
    setBusy(true);
    setError(null);
    try {
      const next = await action();
      onChange(next);
      setRetrying(false);
      if (next.payment?.status === "Pending" && next.payment.redirect_url) window.location.assign(next.payment.redirect_url);
    } catch (e) {
      setError(e instanceof BuyerApiError ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-3 rounded-(--shop-radius) border-2 border-(--shop-primary) bg-white p-4 sm:p-5" aria-labelledby="pay-now" aria-live="polite">
      <h2 id="pay-now" className="text-lg font-bold">Pay {ugx(order.to_pay_online)} by {method}</h2>
      {waiting && payment ? (
        payment.redirect_url ? (
          <div className="space-y-2">
            <p>Finish paying on MarzPay&apos;s card page.</p>
            <a href={payment.redirect_url} className="inline-flex min-h-12 items-center rounded-(--shop-radius-control) bg-(--shop-primary) px-5 font-bold text-(--shop-on-primary)">Go to the card page</a>
          </div>
        ) : (
          <div className="space-y-2">
            <p className="flex items-center gap-2 font-medium"><span className="pi pi-spin pi-spinner text-(--shop-primary)" aria-hidden />Check {ugandanLocal(payment.phone) || "your phone"}: approve {ugx(payment.amount)} with your Mobile Money PIN.</p>
            <p className="text-sm text-black/60">Through {payment.gateway}. This page updates by itself once it is approved.</p>
          </div>
        )
      ) : (
        <div className="space-y-3">
          {payment?.status === "Failed" && !retrying && <p className="rounded-(--shop-radius-control) bg-red-50 p-3 text-sm text-red-800" role="alert">The payment did not go through. {payment.failure_reason ?? "It was declined."}</p>}
          {method === "Mobile Money" && gateways.length === 0 && <p className="rounded-(--shop-radius-control) bg-amber-50 p-3 text-sm text-amber-900">Mobile Money payments are off just now. Try again in a little while, or call the shop.</p>}
          {method === "Mobile Money" && gateways.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2">
              <fieldset className="space-y-2">
                <legend className="mb-1 text-sm font-semibold">Pay through</legend>
                {gateways.map((g) => (
                  <label key={g} className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-(--shop-radius-control) border px-3 ${gateway === g ? "border-(--shop-primary) bg-(--shop-primary-soft)" : "border-black/15"}`}>
                    <input type="radio" name="retry-gateway" checked={gateway === g} onChange={() => setGateway(g)} className="h-4 w-4 accent-(--shop-primary)" />
                    <span className="font-semibold">{g}</span>
                  </label>
                ))}
              </fieldset>
              <label className="block text-sm font-semibold">Mobile Money number
                <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" autoComplete="tel" maxLength={20} placeholder={payment?.phone ?? ugandanLocal(order.buyer_phone) ?? ""}
                  className="mt-1 min-h-12 w-full rounded-(--shop-radius-control) border border-black/15 bg-white px-3 text-base font-normal" />
              </label>
            </div>
          )}
          <button type="button" disabled={busy || (method === "Mobile Money" && gateways.length === 0)} onClick={() => void run(() => buyerApi.pay(order.number, method === "Card" ? null : gateway, phone.trim() || payment?.phone || null))}
            className="flex min-h-12 w-full items-center justify-center rounded-(--shop-radius-control) bg-(--shop-primary) px-5 font-bold text-(--shop-on-primary) disabled:opacity-60 sm:ml-auto sm:w-auto">
            {busy ? "Sending..." : method === "Card" ? `Pay ${ugx(order.to_pay_online)} by card` : `Send the prompt for ${ugx(order.to_pay_online)}`}
          </button>
        </div>
      )}

      {waiting && payment?.is_sandbox && (
        <div className="rounded-(--shop-radius-control) bg-amber-50 p-3 text-sm text-amber-900">
          <p className="font-semibold">Test mode: no money moves. Answer for the phone:</p>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:flex sm:justify-end">
            <button type="button" disabled={busy} onClick={() => void run(() => buyerApi.sandbox(order.number, payment.id, "approve"))} className="ink-fixed min-h-11 rounded-(--shop-radius-control) bg-emerald-700 px-4 font-bold text-white disabled:opacity-60">Approve</button>
            <button type="button" disabled={busy} onClick={() => void run(() => buyerApi.sandbox(order.number, payment.id, "decline"))} className="min-h-11 rounded-(--shop-radius-control) border border-black/20 bg-white px-4 font-bold disabled:opacity-60">Decline</button>
          </div>
        </div>
      )}
      {waiting && <button type="button" onClick={() => setRetrying(true)} className="min-h-11 text-sm font-semibold text-(--shop-primary) hover:underline">No prompt? Send it again or use another number</button>}
      {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
      {order.pay_by && <p className="text-sm text-black/60">Pay by {dateTime(order.pay_by)}, or the order is cancelled.</p>}
    </section>
  );
}
