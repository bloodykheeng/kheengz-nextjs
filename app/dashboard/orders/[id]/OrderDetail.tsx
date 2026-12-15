"use client";

import React, { useState } from "react";
import Image from "next/image";
import { ZoomablePhoto } from "@/components/common/PhotoLightbox";
import { useParams } from "next/navigation";
import { Button } from "primereact/button";
import { Dropdown } from "primereact/dropdown";
import { InputText } from "primereact/inputtext";
import { InputTextarea } from "primereact/inputtextarea";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Dialog } from "@/components/common/Dialog";
import PageError from "@/components/common/PageError";
import { confirmAction } from "@/components/dashboard/ConfirmAction";
import { ShopRecordSkeleton } from "@/components/dashboard/RecordSkeleton";
import { Card, Field, PageHeader, StatusTag } from "@/components/dashboard/ui";
import { useBreadcrumbTitle } from "@/contexts/BreadcrumbContext";
import { useListReturn } from "@/lib/listReturn";
import { usePrimeReactToast } from "@/contexts/PrimeReactToastContext";
import { usePermissions } from "@/hooks/usePermissions";
import { useResetOnOpen } from "@/hooks/useResetOnOpen";
import { dateTime, ugx } from "@/lib/format";
import { ugandanLocal } from "@/lib/phone";
import { getRiders, getShopOrder, moveShopOrder, type MovePayload } from "@/services/orders/orders-service";
import type { ShopOrder, ShopOrderStatus } from "@/services/types/orders";

/** What each next step's button says, and what the shop is told it means. */
const STEP: Record<ShopOrderStatus, { label: string; icon: string; message: string; danger?: boolean }> = {
  "Awaiting payment": { label: "Awaiting payment", icon: "pi-wallet", message: "" },
  Placed: { label: "Placed", icon: "pi-inbox", message: "" },
  Confirmed: { label: "Confirm order", icon: "pi-check", message: "The buyer is told by SMS that you have it in hand." },
  Packed: { label: "Mark packed", icon: "pi-box", message: "Packed and waiting for the rider or the buyer." },
  "Out for delivery": { label: "Send out", icon: "pi-send", message: "" },
  "Ready for collection": { label: "Ready for collection", icon: "pi-shop", message: "The buyer is told by SMS to come for it, and what to pay." },
  Delivered: { label: "Delivered", icon: "pi-check-circle", message: "The buyer has it and paid. Its stock is counted as sold." },
  Collected: { label: "Collected", icon: "pi-check-circle", message: "The buyer has it and paid. Its stock is counted as sold." },
  Cancelled: { label: "Cancel order", icon: "pi-times", message: "", danger: true },
  Returned: { label: "Came back", icon: "pi-replay", message: "", danger: true },
};

/**
 * One shop order (docs/orders.md): the buyer, where it goes, the items, every step so far, and the next steps as
 * buttons. A shop's people move it on; Kheengz may only cancel it. Sending it out asks for the rider; cancelling asks
 * why, and the buyer is told.
 */
/** What the total means now: still to collect, collected, or nothing to collect. */
function totalLabel(order: ShopOrder): string {
  if (order.refund_due > 0) return order.refunded_at ? "Total (refunded to the buyer)" : "Total (to refund to the buyer)";
  if (order.status === "Cancelled" || order.status === "Returned") return `Total (${order.status.toLowerCase()}, nothing to collect)`;
  if (order.payment_method !== "Pay on delivery") return order.paid_at ? `Total (paid by ${order.payment_method})` : `Total (waiting for the buyer's ${order.payment_method} payment)`;
  if (order.status === "Delivered" || order.status === "Collected") return "Total (paid on delivery)";
  return order.fulfilment === "Delivery" ? "To collect on delivery" : "To collect when the buyer collects";
}

export default function OrderDetail() {
  const { id } = useParams<{ id: string }>();
  const { can } = usePermissions();
  const toast = usePrimeReactToast();
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ["shop-order", id], queryFn: () => getShopOrder(id) });
  useBreadcrumbTitle(query.data?.reference);
  const ordersList = useListReturn("/dashboard/orders");
  const [asking, setAsking] = useState<null | "rider" | "Cancelled" | "Returned">(null);

  const move = useMutation({
    mutationFn: (payload: MovePayload) => moveShopOrder(id, payload),
    onSuccess: async (response) => {
      queryClient.setQueryData(["shop-order", id], response.data);
      await queryClient.invalidateQueries({ queryKey: ["shop-orders"] });
      toast.success(response.message);
      setAsking(null);
    },
  });

  if (query.isPending) return <ShopRecordSkeleton />;
  if (query.isError) return <PageError error={query.error} retry={() => void query.refetch()} homeHref="/dashboard/orders" />;
  const order = query.data;

  // Kheengz (`view orders`) watches; only a shop's own people move it on. Kheengz may cancel (`manage orders`).
  const isShop = can("run shops") && !can("view orders");
  const steps = order.next.filter((s) => (isShop ? true : s === "Cancelled" && can("manage orders")));

  const act = (to: ShopOrderStatus) => {
    if (to === "Out for delivery") return setAsking("rider");
    if (to === "Cancelled" || to === "Returned") return setAsking(to);
    confirmAction({ header: `${STEP[to].label}: ${order.reference}?`, message: STEP[to].message, acceptLabel: STEP[to].label, accept: () => move.mutateAsync({ status: to }) });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={<span className="flex flex-wrap items-center gap-3"><span className="font-mono">{order.reference}</span><StatusTag status={order.status} raw /></span>}
        back={{ href: ordersList, label: "Orders" }}
        subtitle={`${order.shop?.name ?? ""} · placed ${dateTime(order.placed_at ?? order.created_at)}${order.confirm_by ? ` · confirm by ${dateTime(order.confirm_by)}` : ""}`}
        actions={steps.length > 0 && (
          <>
            {steps.map((s, i) => (
              <Button key={s} icon={`pi ${STEP[s].icon}`} label={STEP[s].label} severity={STEP[s].danger ? "danger" : undefined} outlined={i > 0 || !!STEP[s].danger}
                loading={move.isPending && move.variables?.status === s} onClick={() => act(s)} />
            ))}
          </>
        )}
      />

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card title="Items">
            <ul className="divide-y divide-(--border-color)">
              {(order.items ?? []).map((item) => (
                <li key={item.id} className="flex gap-3 py-3">
                  <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-(--bg-muted)">
                    {item.photo_url && <ZoomablePhoto photos={[{ src: item.photo_url }]} label="See the photo" className="absolute inset-0"><Image src={item.photo_url} alt="" fill sizes="56px" className="object-cover" /></ZoomablePhoto>}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{item.product_name}</p>
                    {item.variant_label && <p className="text-sm text-(--text-muted)">{item.variant_label}</p>}
                    <p className="text-sm text-(--text-muted)">
                      {item.quantity} {Number(item.quantity) === 1 ? item.unit_name : item.unit_plural} x {ugx(item.unit_price)}
                      {item.unit_price < item.regular_unit_price && <span className="ml-1">(bulk price; usually {ugx(item.regular_unit_price)})</span>}
                    </p>
                  </div>
                  <p className="font-semibold">{ugx(item.line_total)}</p>
                </li>
              ))}
            </ul>
            <dl className="mt-3 space-y-1 border-t border-(--border-color) pt-3 text-sm">
              <div className="flex justify-between"><dt>Items</dt><dd>{ugx(order.items_total)}</dd></div>
              <div className="flex justify-between"><dt>{order.fulfilment === "Delivery" ? "Delivery" : "Collected from the shop"}</dt><dd>{order.fulfilment === "Delivery" ? ugx(order.delivery_fee) : "Free"}</dd></div>
              <div className="flex justify-between text-base font-bold"><dt>{totalLabel(order)}</dt><dd>{ugx(order.total)}</dd></div>
            </dl>
          </Card>

          <Card title="History">
            <ol className="space-y-3 border-l-2 border-(--border-color) pl-4">
              {(order.changes ?? []).map((c) => (
                <li key={c.id} className="text-sm">
                  <p><span className="font-semibold">{c.to}</span> <span className="text-(--text-muted)">{dateTime(c.at)}</span></p>
                  <p className="text-(--text-muted)">{c.actor === "Automatic" ? "Automatically" : c.by ? `By ${c.by} (${c.actor === "Kheengz" ? "Kheengz" : "shop"})` : `By the ${c.actor.toLowerCase()}`}</p>
                  {c.reason && <p>{c.reason}</p>}
                </li>
              ))}
            </ol>
          </Card>
        </div>

        <div className="space-y-5">
          {!isShop && order.shop && (
            <Card title="Shop">
              <p className="font-semibold">{order.shop.name}</p>
              {order.shop.phone && <p className="mt-1"><a href={`tel:+${order.shop.phone}`} className="text-(--brand-ink) hover:underline"><span className="pi pi-phone mr-1 text-xs" aria-hidden />{ugandanLocal(order.shop.phone)}</a></p>}
            </Card>
          )}
          {(order.payment_method !== "Pay on delivery" || order.refund_due > 0) && (
            <Card title="Payment">
              <dl className="space-y-1 text-sm">
                <div className="flex justify-between gap-3"><dt className="text-(--text-muted)">Paid by</dt><dd className="font-semibold">{order.payment_method}{order.payment ? ` (${order.payment.gateway})` : ""}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-(--text-muted)">When</dt><dd>{order.paid_at ? dateTime(order.paid_at) : "Not yet"}</dd></div>
                {!isShop && order.payment?.provider_reference && <div className="flex justify-between gap-3"><dt className="text-(--text-muted)">Gateway reference</dt><dd className="font-mono text-xs">{order.payment.provider_reference}</dd></div>}
                {order.refund_due > 0 && (
                  <div className="flex justify-between gap-3"><dt className="text-(--text-muted)">Refund</dt><dd>{order.refunded_at ? `${ugx(order.refund_due)} sent ${dateTime(order.refunded_at)}${order.refund_reference ? `, ref ${order.refund_reference}` : ""}` : `${ugx(order.refund_due)} owed to the buyer`}</dd></div>
                )}
              </dl>
              {order.refund_due > 0 && !order.refunded_at && !isShop && can("manage payments") && (
                <p className="mt-3 text-sm"><a href="/dashboard/refunds" className="font-semibold text-(--brand-ink) hover:underline">Record the refund on Refunds</a></p>
              )}
            </Card>
          )}
          <Card title="Buyer">
            <p className="font-semibold">{order.buyer.name}</p>
            {order.buyer.phone ? (
              <p className="mt-1"><a href={`tel:+${order.buyer.phone}`} className="text-(--brand-ink) hover:underline"><span className="pi pi-phone mr-1 text-xs" aria-hidden />{ugandanLocal(order.buyer.phone)}</a></p>
            ) : (
              <p className="mt-1 text-sm text-(--text-muted)">No phone given</p>
            )}
            {order.channel !== "Marketplace" && <p className="mt-1 text-sm text-(--text-muted)">Recorded by the shop: {order.channel}</p>}
            {order.buyer.email && <p className="mt-1 text-sm text-(--text-muted)">{order.buyer.email}</p>}
            {order.note && <p className="mt-3 rounded-lg bg-(--bg-muted) p-3 text-sm"><span className="font-semibold">Note: </span>{order.note}</p>}
          </Card>

          {order.delivery ? (
            <Card title="Deliver to">
              <p className="font-semibold">{order.delivery.area}</p>
              <p className="text-sm">{order.delivery.street}</p>
              {order.delivery.directions && <p className="mt-1 text-sm text-(--text-muted)">{order.delivery.directions}</p>}
              {order.usual_time && <p className="mt-2 text-sm text-(--text-muted)">Usual time: {order.usual_time}</p>}
              {order.delivery.latitude && order.delivery.longitude && (
                <a href={`https://www.google.com/maps?q=${order.delivery.latitude},${order.delivery.longitude}`} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-sm font-semibold text-(--brand-ink) hover:underline">Open in Maps</a>
              )}
              {order.rider && (
                <p className="mt-3 rounded-lg bg-(--bg-muted) p-3 text-sm">Rider: <span className="font-semibold">{order.rider.name}</span>, {ugandanLocal(order.rider.phone)}</p>
              )}
            </Card>
          ) : (
            <Card title="Buyer collects">
              <p className="font-semibold">{order.location?.name}</p>
              <p className="text-sm text-(--text-muted)">{order.location?.address}, {order.location?.area}</p>
            </Card>
          )}
        </div>
      </div>

      {order.shop && <RiderDialog visible={asking === "rider"} order={order} vendorId={order.shop.vendor_id} busy={move.isPending} onHide={() => setAsking(null)} onSend={(payload) => move.mutate({ status: "Out for delivery", ...payload })} />}
      <ReasonDialog visible={asking === "Cancelled" || asking === "Returned"} to={asking === "Returned" ? "Returned" : "Cancelled"} order={order} busy={move.isPending}
        onHide={() => setAsking(null)} onSend={(reason) => move.mutate({ status: asking === "Returned" ? "Returned" : "Cancelled", reason })} />
    </div>
  );
}

function RiderDialog({ visible, order, vendorId, busy, onHide, onSend }: { visible: boolean; order: ShopOrder; vendorId: string; busy: boolean; onHide: () => void; onSend: (p: Partial<MovePayload>) => void }) {
  const riders = useQuery({ queryKey: ["riders", vendorId, "active"], queryFn: () => getRiders(vendorId, { active: 1, per_page: 100 }), enabled: visible });
  const [riderId, setRiderId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [plate, setPlate] = useState("");
  useResetOnOpen(visible, order.id, () => { setRiderId(null); setName(""); setPhone(""); setPlate(""); });
  const list = riders.data?.data ?? [];
  const adding = riderId === "new" || (riders.isSuccess && list.length === 0);
  const ready = adding ? name.trim().length >= 2 && phone.replace(/\D/g, "").length >= 9 : !!riderId;

  return (
    <Dialog header={`Send out ${order.reference}`} visible={visible} onHide={onHide} style={{ width: "min(28rem, 95vw)" }} closable={!busy}>
      <div className="space-y-4">
        <p className="text-sm text-(--text-muted)">The buyer gets the rider&apos;s name and phone by SMS, and is told to pay {ugx(order.total)}.</p>
        {list.length > 0 && (
          <Field label="Rider" required>
            <Dropdown value={riderId} onChange={(e) => setRiderId(e.value as string)} className="w-full" placeholder="Pick the rider"
              options={[...list.map((r) => ({ label: `${r.name}, ${ugandanLocal(r.phone)}${r.plate ? ` (${r.plate})` : ""}`, value: r.id })), { label: "Someone else (add a rider)", value: "new" }]} />
          </Field>
        )}
        {adding && (
          <div className="grid gap-3">
            <Field label="Rider's name" required><InputText value={name} onChange={(e) => setName(e.target.value)} className="w-full" /></Field>
            <Field label="Rider's phone" required><InputText value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full" placeholder="Enter the rider's phone number" inputMode="tel" /></Field>
            <Field label="Number plate" hint="Optional"><InputText value={plate} onChange={(e) => setPlate(e.target.value)} className="w-full" placeholder="Enter the number plate" /></Field>
            <p className="text-xs text-(--text-muted)">Saved to your riders for next time.</p>
          </div>
        )}
        <div className="flex justify-end gap-2 border-t border-(--border-color) pt-4">
          <Button type="button" text label="Cancel" onClick={onHide} disabled={busy} />
          <Button type="button" icon="pi pi-send" label="Send out" loading={busy} disabled={!ready}
            onClick={() => onSend(adding ? { rider_name: name.trim(), rider_phone: phone, rider_plate: plate.trim() || null } : { rider_id: riderId })} />
        </div>
      </div>
    </Dialog>
  );
}

function ReasonDialog({ visible, to, order, busy, onHide, onSend }: { visible: boolean; to: "Cancelled" | "Returned"; order: ShopOrder; busy: boolean; onHide: () => void; onSend: (reason: string) => void }) {
  const [reason, setReason] = useState("");
  useResetOnOpen(visible, `${order.id}:${to}`, () => setReason(""));
  const required = to === "Cancelled";

  return (
    <Dialog header={to === "Cancelled" ? `Cancel ${order.reference}?` : `${order.reference} came back?`} visible={visible} onHide={onHide} style={{ width: "min(28rem, 95vw)" }} closable={!busy}>
      <div className="space-y-4">
        <p className="text-sm text-(--text-muted)">
          {to === "Cancelled" ? "The buyer is told by SMS, with your reason. Its items go back in stock." : "The buyer refused it or could not be found. Its items go back in stock."}
        </p>
        {order.paid_at && (
          <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
            The buyer paid {ugx(order.total)} online. Kheengz refunds it in full and it comes off the shop&apos;s balance; the commission comes back, the gateway and payout fees do not.
          </p>
        )}
        <Field label={to === "Cancelled" ? "Why?" : "What happened?"} required={required}>
          <InputTextarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} maxLength={300} className="w-full" autoResize placeholder="Enter the reason" />
        </Field>
        <div className="flex justify-end gap-2 border-t border-(--border-color) pt-4">
          <Button type="button" text label="Keep it" onClick={onHide} disabled={busy} />
          <Button type="button" severity="danger" icon="pi pi-times" label={to === "Cancelled" ? "Cancel order" : "Came back"} loading={busy} disabled={required && reason.trim().length < 3} onClick={() => onSend(reason.trim())} />
        </div>
      </div>
    </Dialog>
  );
}
