"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Button } from "primereact/button";
import { Dropdown } from "primereact/dropdown";
import { InputText } from "primereact/inputtext";
import { InputTextarea } from "primereact/inputtextarea";
import { SelectButton } from "primereact/selectbutton";
import type { AxiosError } from "axios";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, EmptyState, Field, PageHeader } from "@/components/dashboard/ui";
import { confirmAction } from "@/components/dashboard/ConfirmAction";
import { Bar } from "@/components/dashboard/RecordSkeleton";
import { usePrimeReactToast } from "@/contexts/PrimeReactToastContext";
import { useAppRouter } from "@/hooks/useAppRouter";
import { ugx } from "@/lib/format";
import { isValidPhone, toPhoneDigits } from "@/lib/phone";
import { newUlid } from "@/lib/ulid";
import type { ApiErrorBody } from "@/lib/validation";
import { getSaleProducts, recordSale } from "@/services/orders/orders-service";
import type { OrderChannel, RecordedPayment, SaleProduct, SaleVariant } from "@/services/types/orders";
import { getShops } from "@/services/vendors/vendors-service";

type Channel = Exclude<OrderChannel, "Marketplace">;
type Picked = Record<string, { product: SaleProduct; variant: SaleVariant }>;

const CHANNELS: { value: Channel; label: string; detail: string }[] = [
  { value: "Walk-in", label: "Walk-in", detail: "Bought at the shop and taken now. Paid there and then; no commission." },
  { value: "Phone call", label: "Phone call", detail: "Ordered by calling the shop. Delivered or collected later." },
  { value: "WhatsApp", label: "WhatsApp", detail: "Ordered on WhatsApp. Delivered or collected later." },
];

/** The ways a recorded sale is paid: a walk-in there and then; an order also on delivery or collection (D49). */
function paymentsFor(channel: Channel, collect: boolean): { value: RecordedPayment; label: string }[] {
  const paid: { value: RecordedPayment; label: string }[] = [
    { value: "Cash", label: channel === "Walk-in" ? "Cash" : "Already paid in cash" },
    { value: "Mobile Money to the shop", label: channel === "Walk-in" ? "Mobile Money to the shop" : "Already paid by Mobile Money" },
  ];
  return channel === "Walk-in" ? paid : [{ value: "Pay on delivery", label: collect ? "Pays when collecting" : "Pays on delivery" }, ...paid];
}

/** Quantities in thousandths, prices with the bulk breaks: the API's own arithmetic (RecordedOrders), worked again there. */
const toMilli = (q: string) => (Number.isFinite(Number(q)) && Number(q) > 0 ? Math.round(Number(q) * 1000) : 0);
const unitPriceFor = (v: SaleVariant, q: string) => {
  const breaks = v.price_breaks.filter((b) => toMilli(b.min_quantity) <= toMilli(q)).map((b) => b.unit_price);
  return breaks.length ? Math.min(v.price, ...breaks) : v.price;
};
const lineTotal = (unit: number, q: string) => Math.round((unit * toMilli(q)) / 1000);
const words = (q: string, unit: SaleVariant["unit"]) => `${Number(q)} ${Number(q) === 1 ? unit.name : unit.plural}`;

function makeSchema(picked: Picked) {
  return z
    .object({
      shopId: z.string().min(1, "Choose the shop."),
      channel: z.enum(["Walk-in", "Phone call", "WhatsApp"]),
      lines: z.array(z.object({ key: z.string(), variantId: z.string(), quantity: z.string(), price: z.string() })).min(1, "Add what was sold."),
      name: z.string(),
      phone: z.string(),
      fulfilment: z.enum(["Delivery", "Collect"]),
      street: z.string(),
      directions: z.string().max(300, "Keep it under 300 characters."),
      fee: z.string(),
      payment: z.enum(["Pay on delivery", "Cash", "Mobile Money to the shop"]),
      note: z.string().max(500, "Keep it under 500 characters."),
    })
    .superRefine((v, ctx) => {
      const walkIn = v.channel === "Walk-in";
      const asked = new Map<string, number>();
      v.lines.forEach((l) => asked.set(l.variantId, (asked.get(l.variantId) ?? 0) + toMilli(l.quantity)));
      v.lines.forEach((l, i) => {
        const chosen = picked[l.variantId];
        const milli = toMilli(l.quantity);
        if (milli <= 0) ctx.addIssue({ code: "custom", path: ["lines", i, "quantity"], message: "Enter how many." });
        else if (chosen && !chosen.variant.unit.allows_decimals && milli % 1000 !== 0) ctx.addIssue({ code: "custom", path: ["lines", i, "quantity"], message: `Whole ${chosen.variant.unit.plural} only.` });
        else if (chosen?.variant.track_stock && chosen.variant.free !== null && (asked.get(l.variantId) ?? 0) > toMilli(chosen.variant.free)) {
          ctx.addIssue({ code: "custom", path: ["lines", i, "quantity"], message: `Only ${words(chosen.variant.free, chosen.variant.unit)} available. Add stock first, or sell fewer.` });
        }
        if (l.price.trim() && !(Number(l.price) >= 1)) ctx.addIssue({ code: "custom", path: ["lines", i, "price"], message: "Enter a price, or leave it empty for the listed one." });
      });
      if (!walkIn && v.name.trim().length < 2) ctx.addIssue({ code: "custom", path: ["name"], message: "Enter the buyer's name." });
      if (!walkIn && !isValidPhone(toPhoneDigits(v.phone))) ctx.addIssue({ code: "custom", path: ["phone"], message: "Enter the buyer's whole phone number: 10 digits starting with 07. The rider calls it." });
      if (walkIn && v.phone.trim() && !isValidPhone(toPhoneDigits(v.phone))) ctx.addIssue({ code: "custom", path: ["phone"], message: "Enter the whole phone number, 10 digits starting with 07, or leave it empty." });
      if (!walkIn && v.fulfilment === "Delivery" && !v.street.trim()) ctx.addIssue({ code: "custom", path: ["street"], message: "Enter where to deliver." });
      if (!walkIn && v.fulfilment === "Delivery" && v.fee.trim() && !(Number(v.fee) >= 0)) ctx.addIssue({ code: "custom", path: ["fee"], message: "Enter the delivery fee in shillings, or leave it empty." });
      if (walkIn && v.payment === "Pay on delivery") ctx.addIssue({ code: "custom", path: ["payment"], message: "A walk-in pays there and then: cash or Mobile Money." });
    });
}
type Values = z.infer<ReturnType<typeof makeSchema>>;

/**
 * Record a sale the shop made itself (Phase 1 step 7, D49), the website's twin of the phone app's: how it came (a walk-in,
 * a phone call, WhatsApp), what was sold with the listed or an agreed price, the buyer and delivery for an order, and how
 * it was paid. Kheengz numbers it, checks the stock again, and it joins the shop's orders like any other.
 */
export default function RecordSale() {
  const toast = usePrimeReactToast();
  const router = useAppRouter();
  const queryClient = useQueryClient();
  const [picked, setPicked] = useState<Picked>({});
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const schema = useMemo(() => makeSchema(picked), [picked]);

  const shops = useQuery({ queryKey: ["record-sale-shops"], queryFn: () => getShops({ per_page: 100 }) });
  const shopList = useMemo(() => (shops.data?.data ?? []).filter((s) => s.status === "Active"), [shops.data]);

  const { control, handleSubmit, setValue, setError, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { shopId: "", channel: "Walk-in", lines: [], name: "", phone: "", fulfilment: "Delivery", street: "", directions: "", fee: "", payment: "Cash", note: "" },
    mode: "onTouched",
  });
  const lines = useFieldArray({ control, name: "lines", keyName: "_key" });
  const values = useWatch({ control });
  const shopId = values.shopId ?? "";
  const channel = (values.channel ?? "Walk-in") as Channel;
  const walkIn = channel === "Walk-in";
  const delivery = !walkIn && values.fulfilment === "Delivery";
  const payments = paymentsFor(channel, !walkIn && values.fulfilment === "Collect");

  // One shop: chosen for them. A shop changed: the lines belong to the old one.
  useEffect(() => {
    if (!shopId && shopList.length === 1) setValue("shopId", shopList[0].id);
  }, [shopId, shopList, setValue]);
  // The payment follows the way it came: a walk-in cannot pay on delivery.
  useEffect(() => {
    if (!payments.some((m) => m.value === values.payment)) setValue("payment", payments[0].value);
  }, [payments, values.payment, setValue]);
  // The search waits for typing to pause.
  useEffect(() => {
    const t = setTimeout(() => setTerm(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  const results = useQuery({ queryKey: ["sale-products", shopId, term], queryFn: () => getSaleProducts(shopId, term), enabled: !!shopId });

  const priced = (values.lines ?? []).map((l) => {
    const chosen = l.variantId ? picked[l.variantId] : undefined;
    const unit = l.price?.trim() ? Math.round(Number(l.price)) : chosen ? unitPriceFor(chosen.variant, l.quantity ?? "0") : 0;
    return { unit, total: lineTotal(unit, l.quantity ?? "0") };
  });
  const itemsTotal = priced.reduce((sum, l) => sum + l.total, 0);
  const deliveryFee = delivery ? Math.max(0, Math.round(Number(values.fee) || 0)) : 0;

  const add = (product: SaleProduct, variant: SaleVariant) => {
    setPicked((now) => ({ ...now, [variant.id]: { product, variant } }));
    lines.append({ key: newUlid(), variantId: variant.id, quantity: "1", price: "" });
  };

  const save = useMutation({
    mutationFn: (v: Values) =>
      recordSale(v.shopId, {
        id: newUlid(),
        channel: v.channel,
        name: v.name.trim() || null,
        phone: v.phone.trim() ? toPhoneDigits(v.phone) : null,
        fulfilment: walkIn ? null : v.fulfilment,
        payment_method: v.payment,
        delivery_fee: delivery ? deliveryFee : null,
        street: delivery ? v.street.trim() : null,
        directions: delivery ? v.directions.trim() || null : null,
        note: v.note.trim() || null,
        lines: v.lines.map((l) => ({ variant_id: l.variantId, quantity: String(Number(l.quantity)), unit_price: l.price.trim() ? Math.round(Number(l.price)) : null })),
      }),
    meta: { skipGlobalError: true },
    onSuccess: async (response) => {
      await queryClient.invalidateQueries({ queryKey: ["shop-orders"] });
      toast.success(response.message);
      router.push(`/dashboard/orders/${response.data.id}`);
    },
    onError: (e: AxiosError<ApiErrorBody>) => {
      const found = e.response?.data?.errors ?? {};
      const own: Record<string, keyof Values> = { name: "name", phone: "phone", street: "street", directions: "directions", delivery_fee: "fee", payment_method: "payment", note: "note", lines: "lines" };
      let placed = false;
      Object.entries(found).forEach(([key, messages]) => {
        const line = key.match(/^lines\.(\d+)\.(quantity|unit_price|variant_id)$/);
        if (line) {
          setError(`lines.${Number(line[1])}.${line[2] === "unit_price" ? "price" : "quantity"}`, { message: messages[0] });
          placed = true;
        } else if (own[key]) {
          setError(own[key], { message: messages[0] });
          placed = true;
        }
      });
      if (!placed) toast.error(e.response?.data?.message ?? "The sale was not recorded. Try again.");
    },
  });

  const submit = handleSubmit((v) => {
    const what = walkIn ? "this walk-in sale" : `this ${channel === "WhatsApp" ? "WhatsApp" : "phone"} order`;
    const paid = payments.find((m) => m.value === v.payment)?.label.toLowerCase() ?? "";
    confirmAction({
      header: `Record ${what}?`,
      message: `${ugx(itemsTotal + deliveryFee)}, ${paid}. It joins your orders${walkIn ? " as handed over" : ", waiting to be confirmed and sent"}.`,
      acceptLabel: "Record",
      accept: () => save.mutateAsync(v),
    });
  });

  const lineError = (i: number, field: "quantity" | "price") => errors.lines?.[i]?.[field]?.message;

  return (
    <div className="space-y-5">
      <PageHeader title="Record a sale" subtitle="A walk-in, or an order taken by phone or WhatsApp. It joins your orders and stock like any other." back={{ href: "/dashboard/orders", label: "Orders" }} />
      <form noValidate onSubmit={submit} className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <div className="min-w-0 space-y-5">
          <Card title="The sale">
            <div className="space-y-4">
              {shopList.length > 1 && (
                <Field label="Shop" required error={errors.shopId?.message}>
                  <Controller control={control} name="shopId" render={({ field }) => (
                    <Dropdown value={field.value} options={shopList.map((s) => ({ label: s.name, value: s.id }))} placeholder="Choose the shop" className="w-full" invalid={!!errors.shopId}
                      onChange={(e) => { field.onChange(e.value); lines.replace([]); setPicked({}); }} />
                  )} />
                </Field>
              )}
              <Field label="How it came" required hint={CHANNELS.find((c) => c.value === channel)?.detail}>
                <Controller control={control} name="channel" render={({ field }) => (
                  <SelectButton value={field.value} options={CHANNELS} optionLabel="label" optionValue="value" allowEmpty={false} onChange={(e) => field.onChange(e.value)} />
                )} />
              </Field>

              <Field label="What was sold" required error={typeof errors.lines?.message === "string" ? errors.lines.message : undefined}>
                <div className="space-y-3">
                  <span className="p-input-icon-left block w-full">
                    <InputText value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search products, SKU or barcode" aria-label="Search products" className="w-full" disabled={!shopId} />
                  </span>
                  {!shopId ? (
                    <p className="text-sm text-(--text-muted)">Choose the shop first.</p>
                  ) : results.isPending ? (
                    <ul className="space-y-2" role="status" aria-label="Loading">{[0, 1, 2].map((i) => <li key={i}><Bar w="w-64" /></li>)}</ul>
                  ) : (results.data?.data ?? []).length === 0 ? (
                    <p className="text-sm text-(--text-muted)">{term ? `No product on sale matches "${term}".` : "No products on sale yet."}</p>
                  ) : (
                    <ul className="max-h-72 divide-y divide-(--border-color) overflow-y-auto rounded-xl border border-(--border-color)">
                      {(results.data?.data ?? []).flatMap((p) => p.variants.map((v) => {
                        const out = v.track_stock && v.free !== null && toMilli(v.free) <= 0;
                        return (
                          <li key={v.id} className="flex items-center gap-3 px-3 py-2">
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-medium text-(--text-primary)">{v.label ? `${p.name}, ${v.label}` : p.name}</span>
                              <span className={`block text-xs ${out ? "text-red-600" : "text-(--text-muted)"}`}>
                                {ugx(v.price)} / {v.unit.name} · {!v.track_stock || v.free === null ? "stock not counted" : out ? "out of stock" : `${words(v.free, v.unit)} available`}
                              </span>
                            </span>
                            <Button type="button" size="small" outlined icon="pi pi-plus" label="Add" disabled={out} aria-label={`Add ${p.name}${v.label ? `, ${v.label}` : ""}`} onClick={() => add(p, v)} />
                          </li>
                        );
                      }))}
                    </ul>
                  )}

                  {lines.fields.length === 0 ? (
                    <EmptyState icon="pi-shopping-cart" title="Nothing added yet" body="Search above and add what was sold." />
                  ) : (
                    <ul className="divide-y divide-(--border-color) rounded-xl border border-(--border-color)">
                      {lines.fields.map((l, i) => {
                        const chosen = picked[l.variantId];
                        return (
                          <li key={l._key} className="grid gap-2 px-3 py-3 sm:grid-cols-[minmax(0,1fr)_7rem_9rem_auto] sm:items-start">
                            <span className="min-w-0">
                              <span className="block truncate text-sm font-medium text-(--text-primary)">{chosen ? (chosen.variant.label ? `${chosen.product.name}, ${chosen.variant.label}` : chosen.product.name) : "Product"}</span>
                              <span className="block text-xs text-(--text-muted)">{ugx(priced[i]?.unit ?? 0)} each · {ugx(priced[i]?.total ?? 0)}</span>
                            </span>
                            <Controller control={control} name={`lines.${i}.quantity`} render={({ field }) => (
                              <span>
                                <InputText {...field} inputMode="decimal" aria-label={`How many ${chosen?.variant.unit.plural ?? ""}`} placeholder="How many" className="w-full" invalid={!!lineError(i, "quantity")} />
                                {lineError(i, "quantity") && <span className="mt-1 block text-xs text-red-600">{lineError(i, "quantity")}</span>}
                              </span>
                            )} />
                            <Controller control={control} name={`lines.${i}.price`} render={({ field }) => (
                              <span>
                                <InputText {...field} inputMode="numeric" aria-label="Price each (UGX)" placeholder="Listed price" className="w-full" invalid={!!lineError(i, "price")} />
                                {lineError(i, "price") && <span className="mt-1 block text-xs text-red-600">{lineError(i, "price")}</span>}
                              </span>
                            )} />
                            <Button type="button" text severity="danger" icon="pi pi-trash" aria-label="Remove this line" onClick={() => lines.remove(i)} />
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </Field>
            </div>
          </Card>

          <Card title={walkIn ? "The buyer (optional)" : "The buyer"}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name" required={!walkIn} error={errors.name?.message}>
                <Controller control={control} name="name" render={({ field }) => <InputText {...field} placeholder="Enter the buyer's name" className="w-full" invalid={!!errors.name} />} />
              </Field>
              <Field label="Phone" required={!walkIn} hint={walkIn ? "For a receipt later, or leave it empty." : "The rider calls it; Kheengz texts the order number."} error={errors.phone?.message}>
                <Controller control={control} name="phone" render={({ field }) => <InputText {...field} inputMode="tel" placeholder="Enter the buyer's phone number" className="w-full" invalid={!!errors.phone} />} />
              </Field>
              {!walkIn && (
                <Field label="Delivery or collection" required className="sm:col-span-2">
                  <Controller control={control} name="fulfilment" render={({ field }) => (
                    <SelectButton value={field.value} options={[{ label: "We deliver", value: "Delivery" }, { label: "They collect", value: "Collect" }]} allowEmpty={false} onChange={(e) => field.onChange(e.value)} />
                  )} />
                </Field>
              )}
              {delivery && (
                <>
                  <Field label="Where" required error={errors.street?.message}>
                    <Controller control={control} name="street" render={({ field }) => <InputText {...field} placeholder="Enter the delivery place" className="w-full" invalid={!!errors.street} />} />
                  </Field>
                  <Field label="Delivery fee (UGX)" hint="Added to the total." error={errors.fee?.message}>
                    <Controller control={control} name="fee" render={({ field }) => <InputText {...field} inputMode="numeric" placeholder="Enter the delivery fee" className="w-full" invalid={!!errors.fee} />} />
                  </Field>
                  <Field label="Directions (optional)" className="sm:col-span-2" error={errors.directions?.message}>
                    <Controller control={control} name="directions" render={({ field }) => <InputText {...field} placeholder="Enter the directions" className="w-full" />} />
                  </Field>
                </>
              )}
            </div>
          </Card>

          <Card title="Payment">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="How it is paid" required error={errors.payment?.message}>
                <Controller control={control} name="payment" render={({ field }) => (
                  <Dropdown value={field.value} options={payments} optionLabel="label" optionValue="value" onChange={(e) => field.onChange(e.value)} className="w-full" invalid={!!errors.payment} />
                )} />
              </Field>
              <Field label="Note (optional)" error={errors.note?.message}>
                <Controller control={control} name="note" render={({ field }) => <InputTextarea {...field} rows={2} autoResize placeholder="Enter a note" className="w-full" />} />
              </Field>
            </div>
          </Card>
        </div>

        <Card title="Total" className="lg:sticky lg:top-20">
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between"><dt className="text-(--text-secondary)">Items</dt><dd>{ugx(itemsTotal)}</dd></div>
            {delivery && <div className="flex justify-between"><dt className="text-(--text-secondary)">Delivery</dt><dd>{ugx(deliveryFee)}</dd></div>}
            <div className="flex justify-between border-t border-(--border-color) pt-2 text-base font-semibold"><dt>Total</dt><dd>{ugx(itemsTotal + deliveryFee)}</dd></div>
          </dl>
          <p className="mt-3 text-xs text-(--text-muted)">{walkIn ? "A walk-in is handed over and paid now, with no commission." : "The order waits for you to confirm and send it, as any order."}</p>
          <div className="mt-4 flex justify-end">
            <Button type="submit" icon="pi pi-check" label="Record the sale" loading={save.isPending} className="w-full sm:w-auto" />
          </div>
        </Card>
      </form>
    </div>
  );
}
