"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Button } from "primereact/button";
import { InputNumber } from "primereact/inputnumber";
import { InputTextarea } from "primereact/inputtextarea";
import { SelectButton } from "primereact/selectbutton";
import type { DataTablePageEvent } from "primereact/datatable";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Dialog } from "@/components/common/Dialog";
import PageError from "@/components/common/PageError";
import { confirmAction, confirmSubmit, guardedClose } from "@/components/dashboard/ConfirmAction";
import PhoneField from "@/components/dashboard/forms/PhoneField";
import { ListPageSkeleton } from "@/components/dashboard/RecordSkeleton";
import PrimeReactDataTable from "@/components/dashboard/tables/PrimeReactDataTable";
import { Card, Field, PageHeader, StatCard, StatusTag, SwitchRow } from "@/components/dashboard/ui";
import { useBreadcrumbTitle } from "@/contexts/BreadcrumbContext";
import { usePrimeReactToast } from "@/contexts/PrimeReactToastContext";
import { useListParams, DEFAULT_PAGE } from "@/hooks/useListParams";
import ListSearch from "@/components/dashboard/tables/ListSearch";
import { useResetOnOpen } from "@/hooks/useResetOnOpen";
import { APP_NAME } from "@/lib/brand";
import { dateTime, ugx } from "@/lib/format";
import { toPhoneDigits, ugandanLocal } from "@/lib/phone";
import { applyServerErrors, requiredText, ugMobile } from "@/lib/validation";
import {
  adjustShopLedger,
  getShopLedger,
  getShopMoney,
  getShopPayouts,
  payOutShop,
  payShopDebt,
  sandboxShopPayment,
  saveShopPaymentMethods,
} from "@/services/money/money-service";
import type { ExportColumn } from "@/lib/exportRows";
import type { Gateway, LedgerEntry, Payout, ShopMoney as Money } from "@/services/types/money";

const VIEWS = [
  { label: "Every line", value: "" },
  { label: "Payouts", value: "payouts" },
];

/**
 * A shop's money (docs/payments.md; D41): what Kheengz holds for it or what it owes, where and when it is paid out,
 * paying a debt by Mobile Money, which ways buyers may pay it online, and every line behind the balance. Its Owners
 * and Kheengz see it; Kheengz also adjusts the balance and sends a payout by hand.
 */
export default function ShopMoney() {
  const { id } = useParams<{ id: string }>();
  const money = useQuery({
    queryKey: ["shop-money", id],
    queryFn: () => getShopMoney(id),
    // While a debt prompt is out, look again often: the answer comes from the phone.
    refetchInterval: (q) => (q.state.data?.debt_payment?.status === "Pending" || q.state.data?.payout_in_flight ? 3_000 : false),
  });
  useBreadcrumbTitle(money.data?.shop.name);

  if (money.isPending) return <ListPageSkeleton padded={false} />;
  if (money.isError) return <PageError error={money.error} retry={() => void money.refetch()} homeHref={`/dashboard/shops/${id}`} />;
  const m = money.data;

  return (
    <div className="space-y-5">
      <PageHeader title="Money" subtitle={`${m.shop.name}: what ${APP_NAME} holds for it, what it owes, and every line behind it.`} back={{ href: `/dashboard/shops/${m.shop.id}`, label: m.shop.name }} actions={<Actions money={m} />} />
      <DebtBanner money={m} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label={m.owed > 0 ? "Owed to Kheengz" : "Held for the shop"} value={ugx(m.owed > 0 ? m.owed : m.held)} icon="pi-wallet" tone={m.owed > 0 ? "danger" : "brand"}
          hint={m.owed > 0 ? `Since ${dateTime(m.owing_since)}` : m.held > 0 ? "Paid out once it reaches the minimum" : "Nothing waiting"} />
        <StatCard label="Debt limit" value={ugx(m.limits.amount)} icon="pi-shield" tone="muted" hint={`Or ${m.limits.days} days owing, whichever comes first`} />
        <StatCard label="Commission" value={`${(m.terms.commission_bps / 100).toLocaleString("en-UG", { maximumFractionDigits: 2 })}%`} icon="pi-percentage" tone="info"
          hint={[m.terms.fixed_fee_per_order ? `+ ${ugx(m.terms.fixed_fee_per_order)} an order` : "", m.terms.service_fee_per_order ? `${ugx(m.terms.service_fee_per_order)} service fee` : "", "on items, not delivery"].filter(Boolean).join(", ")} />
        <StatCard label="Paid out to" value={m.destination ? m.destination.label.split(" · ")[0] : "Not chosen"} icon="pi-send" tone={m.destination?.status === "Verified" ? "brand" : "accent"}
          hint={m.destination ? [...m.destination.label.split(" · ").slice(1), m.destination.status].join(" · ") : "Choose one on the shop's page"} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <PayoutStatus money={m} />
        {m.owed > 0 ? <PayDebt money={m} /> : <PaymentMethods money={m} />}
      </div>
      {m.owed > 0 && <PaymentMethods money={m} />}
      <Lines shopId={m.shop.id} />
    </div>
  );
}

/** Hidden, or close to it: say so first, with what to do. */
function DebtBanner({ money: m }: { money: Money }) {
  if (m.hidden_at) {
    return (
      <p className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/30 dark:text-red-200" role="alert">
        <span className="font-semibold">Buyers cannot see this shop</span> since {dateTime(m.hidden_at)}: it owes {ugx(m.owed)}, over its limit. It shows again as soon as the debt is paid.
      </p>
    );
  }
  if (m.warned_at && m.owed > 0) {
    return (
      <p className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200" role="status">
        <span className="font-semibold">Close to the limit.</span> Pay {ugx(m.owed)} by {dateTime(m.pay_by)} or before it reaches {ugx(m.limits.amount)}, or buyers stop seeing this shop.
      </p>
    );
  }
  return null;
}

function Actions({ money: m }: { money: Money }) {
  const toast = usePrimeReactToast();
  const queryClient = useQueryClient();
  const [adjusting, setAdjusting] = useState(false);
  const payOut = useMutation({
    mutationFn: () => payOutShop(m.shop.id),
    onSuccess: async (response) => {
      await queryClient.invalidateQueries({ queryKey: ["shop-money", m.shop.id] });
      await queryClient.invalidateQueries({ queryKey: ["shop-lines", m.shop.id] });
      toast.success(response.message);
    },
  });
  if (!m.can.manage) return null;
  const canPayOut = m.held > 0 && !m.payout_in_flight && !m.payout_blocker;

  return (
    <>
      <Button outlined icon="pi pi-sliders-h" label="Adjust balance" onClick={() => setAdjusting(true)} />
      <Button icon="pi pi-send" label="Pay out now" disabled={!canPayOut} loading={payOut.isPending}
        tooltip={canPayOut ? undefined : m.payout_blocker ?? (m.payout_in_flight ? "A payout is already on its way." : "Nothing to pay out.")} tooltipOptions={{ showOnDisabled: true, position: "bottom" }}
        onClick={() => confirmAction({ header: `Pay ${m.shop.name} now?`, message: `Its whole balance, ${ugx(m.held)} less the payout fee, goes to ${m.destination?.label}.`, acceptLabel: "Pay out", accept: () => payOut.mutateAsync() })} />
      <AdjustDialog money={m} visible={adjusting} onClose={() => setAdjusting(false)} />
    </>
  );
}

const adjustSchema = z.object({
  amount: z.number().int().nullable().refine((v) => v !== null && v !== 0, "Enter an amount other than zero."),
  note: requiredText("Say why, so the shop and the audit trail know.", 5).max(255, "Keep it under 255 characters."),
});
type AdjustValues = z.infer<typeof adjustSchema>;

/** A signed line of Kheengz's own to put a mistake right: lines are never edited. */
function AdjustDialog({ money: m, visible, onClose }: { money: Money; visible: boolean; onClose: () => void }) {
  const toast = usePrimeReactToast();
  const queryClient = useQueryClient();
  const [formError, setFormError] = useState<string | null>(null);
  const { control, handleSubmit, reset, setError, formState: { errors, isDirty } } = useForm<AdjustValues>({ resolver: zodResolver(adjustSchema), defaultValues: { amount: null, note: "" } });
  useResetOnOpen(visible, m.shop.id, () => {
    setFormError(null);
    reset({ amount: null, note: "" });
  });
  const save = useMutation({
    mutationFn: (v: AdjustValues) => adjustShopLedger(m.shop.id, { amount: v.amount ?? 0, note: v.note }),
    meta: { skipGlobalError: true },
    onSuccess: async (response) => {
      await queryClient.invalidateQueries({ queryKey: ["shop-money", m.shop.id] });
      await queryClient.invalidateQueries({ queryKey: ["shop-lines", m.shop.id] });
      toast.success(response.message);
      onClose();
    },
    onError: (error) => setFormError(applyServerErrors(error, setError, ["amount", "note"])),
  });
  const close = guardedClose(isDirty, save.isPending, onClose);

  return (
    <Dialog header={`Adjust ${m.shop.name}'s balance`} visible={visible} onHide={close} style={{ width: "min(30rem, 95vw)" }} closable={!save.isPending}>
      <form className="space-y-4" noValidate onSubmit={handleSubmit((v) => { setFormError(null); confirmSubmit(`an adjustment of ${ugx(v.amount ?? 0)}`, () => save.mutateAsync(v)); })}>
        <Field label="Amount" required hint="Above zero adds to what the shop is owed; below zero takes it off (a minus sign)." error={errors.amount?.message} htmlFor="adjust-amount">
          <Controller control={control} name="amount" render={({ field }) => (
            <InputNumber inputId="adjust-amount" value={field.value} onValueChange={(e) => field.onChange(e.value ?? null)} onBlur={field.onBlur} prefix="UGX " min={-100_000_000} max={100_000_000} className="w-full" invalid={!!errors.amount} />
          )} />
        </Field>
        <Field label="Why" required error={errors.note?.message} htmlFor="adjust-note">
          <Controller control={control} name="note" render={({ field }) => <InputTextarea id="adjust-note" {...field} rows={3} autoResize className="w-full" invalid={!!errors.note} />} />
        </Field>
        {formError && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-300">{formError}</p>}
        <div className="flex justify-end gap-2 border-t border-(--border-color) pt-4">
          <Button type="button" text label="Cancel" onClick={close} disabled={save.isPending} />
          <Button type="submit" icon="pi pi-check" label="Post it" loading={save.isPending} />
        </div>
      </form>
    </Dialog>
  );
}

/** A payout on its way, or why none is going. */
function PayoutStatus({ money: m }: { money: Money }) {
  const p = m.payout_in_flight;
  return (
    <Card title="Payouts">
      {p ? (
        <div className="space-y-1 text-sm">
          <p className="flex flex-wrap items-center gap-2 font-semibold">{ugx(p.amount)} to {p.destination} <StatusTag status={p.status} raw /></p>
          <p className="text-(--text-muted)">Fee {ugx(p.fee)}. Asked {dateTime(p.created_at)}{p.attempts > 1 ? `, try ${p.attempts}` : ""}.{p.is_sandbox ? " Test mode: no money moves." : ""}</p>
        </div>
      ) : m.payout_blocker ? (
        <p className="text-sm text-amber-800 dark:text-amber-300">{m.payout_blocker}</p>
      ) : m.owed > 0 ? (
        <p className="text-sm text-(--text-muted)">Sales paid online first pay off the {ugx(m.owed)} owed; what is left is paid out to {m.destination?.label ?? "the shop's payout destination"}.</p>
      ) : m.held > 0 ? (
        <p className="text-sm text-(--text-muted)">{ugx(m.held)} is paid out with the next sale paid online.</p>
      ) : (
        <p className="text-sm text-(--text-muted)">Nothing waiting. Each sale paid online is paid out to {m.destination?.label ?? "the shop's payout destination"} as soon as it lands, less the commission and fees.</p>
      )}
      {!m.destination && m.can.own && <p className="mt-3 text-sm"><Link href={`/dashboard/shops/${m.shop.id}`} className="font-semibold text-(--brand-ink) hover:underline">Choose where the shop is paid</Link></p>}
    </Card>
  );
}

/** What the shop owes, paid by a Mobile Money prompt (D41). Only its Owners send one. */
function PayDebt({ money: m }: { money: Money }) {
  const toast = usePrimeReactToast();
  const queryClient = useQueryClient();
  const gateways = m.platform.gateways;
  const [gateway, setGateway] = useState<Gateway | null>(gateways[0] ?? null);
  const [phone, setPhone] = useState(toPhoneDigits(m.shop.phone));
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const pending = m.debt_payment?.status === "Pending" ? m.debt_payment : null;
  const last = m.debt_payment;

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ["shop-money", m.shop.id] });
    await queryClient.invalidateQueries({ queryKey: ["shop-lines", m.shop.id] });
  };
  const pay = useMutation({
    mutationFn: () => payShopDebt(m.shop.id, { gateway: gateway!, phone }),
    onSuccess: async (response) => {
      await refresh();
      toast.success(response.message);
    },
  });
  const sandbox = useMutation({
    mutationFn: ({ paymentId, outcome }: { paymentId: string; outcome: "approve" | "decline" }) => sandboxShopPayment(m.shop.id, paymentId, outcome),
    onSuccess: refresh,
  });

  const send = () => {
    const check = ugMobile().safeParse(phone);
    setPhoneError(check.success ? null : check.error.issues[0]?.message ?? "Enter the Mobile Money number.");
    if (!check.success || !gateway) return;
    confirmAction({
      header: `Pay ${ugx(m.debt_to_pay)}?`,
      message: `A prompt for ${ugx(m.debt_to_pay)} goes to ${ugandanLocal(phone) || phone} through ${gateway}. Approve it with the Mobile Money PIN.${m.debt_to_pay > m.owed ? ` The ${ugx(m.debt_to_pay - m.owed)} above the debt stays as credit (the smallest prompt is ${ugx(m.debt_to_pay)}).` : ""}`,
      acceptLabel: "Send the prompt",
      accept: () => pay.mutateAsync(),
    });
  };

  return (
    <Card title={`Pay what the shop owes: ${ugx(m.owed)}`}>
      {pending ? (
        <div className="space-y-3 text-sm">
          <p className="flex items-center gap-2 font-medium"><span className="pi pi-spin pi-spinner text-(--brand)" aria-hidden />Check {ugandanLocal(pending.phone) || pending.phone}: approve {ugx(pending.amount)} with the Mobile Money PIN.</p>
          <p className="text-(--text-muted)">Through {pending.gateway}. This updates by itself once it is approved.</p>
          {pending.is_sandbox && m.can.own && (
            <div className="rounded-lg bg-amber-50 p-3 text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
              <p className="font-semibold">Test mode: no money moves. Answer for the phone:</p>
              <div className="mt-2 grid grid-cols-2 gap-2 *:justify-center sm:flex sm:justify-end">
                <Button size="small" severity="success" label="Approve" loading={sandbox.isPending && sandbox.variables?.outcome === "approve"} disabled={sandbox.isPending} onClick={() => sandbox.mutate({ paymentId: pending.id, outcome: "approve" })} />
                <Button size="small" outlined label="Decline" loading={sandbox.isPending && sandbox.variables?.outcome === "decline"} disabled={sandbox.isPending} onClick={() => sandbox.mutate({ paymentId: pending.id, outcome: "decline" })} />
              </div>
            </div>
          )}
        </div>
      ) : m.can.own ? (
        <div className="space-y-4">
          {last?.status === "Failed" && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/30 dark:text-red-200" role="alert">The last payment did not go through. {last.failure_reason ?? "It was declined."}</p>}
          {gateways.length === 0 ? (
            <p className="text-sm text-amber-800 dark:text-amber-300">Mobile Money payments are off just now. Try again later.</p>
          ) : (
            <>
              <Field label="Pay through" required>
                <SelectButton value={gateway} options={gateways.map((g) => ({ label: g, value: g }))} onChange={(e) => e.value && setGateway(e.value as Gateway)} allowEmpty={false} />
              </Field>
              <Field label="Mobile Money number" required error={phoneError ?? undefined}>
                <PhoneField value={phone} onChange={setPhone} ugandaOnly invalid={!!phoneError} />
              </Field>
              <div className="flex justify-end"><Button icon="pi pi-mobile" label={`Send a prompt for ${ugx(m.debt_to_pay)}`} loading={pay.isPending} onClick={send} className="w-full justify-center sm:w-auto" /></div>
            </>
          )}
        </div>
      ) : (
        <p className="text-sm text-(--text-muted)">The shop&apos;s Owners pay it from here by Mobile Money, or it comes off their next sale paid online.</p>
      )}
    </Card>
  );
}

/** Which ways buyers may pay this shop online; pay on delivery is set per delivery area. */
function PaymentMethods({ money: m }: { money: Money }) {
  const toast = usePrimeReactToast();
  const queryClient = useQueryClient();
  const save = useMutation({
    mutationFn: (next: { accepts_mobile_money: boolean; accepts_card: boolean }) => saveShopPaymentMethods(m.shop.id, next),
    onSuccess: (response) => {
      queryClient.setQueryData(["shop-money", m.shop.id], response.data);
      toast.success(response.message);
    },
  });
  const change = (next: { accepts_mobile_money: boolean; accepts_card: boolean }, what: string) =>
    confirmAction({ header: "Change how buyers pay?", message: what, acceptLabel: "Yes, change it", accept: () => save.mutateAsync(next) });
  const disabled = !m.can.own || save.isPending;

  return (
    <Card title="Ways buyers pay online">
      <div className="divide-y divide-(--border-color)">
        <SwitchRow label="Mobile Money" hint={m.platform.gateways.length ? `Through ${m.platform.gateways.join(" or ")}. Paid before the shop sees the order.` : "Off for every shop just now."}
          checked={m.accepts_mobile_money} disabled={disabled}
          onChange={(v) => change({ accepts_mobile_money: v, accepts_card: m.accepts_card }, v ? "Buyers may pay this shop by Mobile Money at checkout." : "Buyers can no longer pay this shop by Mobile Money. Orders already paid are not affected.")} />
        <SwitchRow label="Card" hint={m.platform.card_enabled ? "Visa and Mastercard, through MarzPay." : "Off for every shop just now."}
          checked={m.accepts_card} disabled={disabled || (!m.platform.card_enabled && !m.accepts_card)}
          onChange={(v) => change({ accepts_mobile_money: m.accepts_mobile_money, accepts_card: v }, v ? "Buyers may pay this shop by card at checkout." : "Buyers can no longer pay this shop by card.")} />
      </div>
      <p className="mt-3 text-xs text-(--text-muted)">Pay on delivery is set area by area on <Link href={`/dashboard/shops/${m.shop.id}/delivery`} className="font-semibold text-(--brand-ink) hover:underline">Delivery</Link>.</p>
    </Card>
  );
}

/**
 * Every ledger line, or the payouts, paged and searched, in the URL. Switching between them clears the search: a
 * ledger line is found by its note or order, a payout by its reference or account.
 */
function Lines({ shopId }: { shopId: string }) {
  const { page, pageSize, search, first, getParam, pushParams, setFilters } = useListParams();
  const view = getParam("view");
  const list = {
    shopId,
    page,
    pageSize,
    search,
    header: (
      <div className="flex flex-wrap items-center gap-2">
        <ListSearch key={view} value={search} onSearch={(s) => setFilters({ search: s })}
          placeholder={view === "payouts" ? "Payout or account" : "Note or order number"} label={view === "payouts" ? "Search payouts" : "Search the ledger"} />
        <SelectButton value={view} options={VIEWS} onChange={(e) => pushParams({ view: (e.value as string | null) ?? view, search: "", page: DEFAULT_PAGE })} allowEmpty={false} />
      </div>
    ),
    paging: (total: number) => ({ total, rows: pageSize, first, onPageChange: (e: DataTablePageEvent) => pushParams({ page: (e.page ?? 0) + 1, pageSize: e.rows }) }),
  };
  return view === "payouts" ? <PayoutLines {...list} /> : <LedgerLines {...list} />;
}

type ListProps = { shopId: string; page: number; pageSize: number; search: string; header: React.ReactNode; paging: (total: number) => { total: number; rows: number; first: number; onPageChange: (e: DataTablePageEvent) => void } };

function LedgerLines({ shopId, page, pageSize, search, header, paging }: ListProps) {
  const filters = { "filter[search]": search || undefined };
  const lines = useQuery({
    queryKey: ["shop-lines", shopId, "ledger", page, pageSize, search],
    queryFn: () => getShopLedger(shopId, { ...filters, page, per_page: pageSize }),
    placeholderData: (previous) => previous,
  });
  const columns = [
    { field: "created_at", header: "When", type: "date" as const, body: (e: LedgerEntry) => dateTime(e.created_at) },
    { field: "kind", header: "What", body: (e: LedgerEntry) => <span className="font-medium">{e.kind}{e.note && <span className="block text-xs font-normal text-(--text-muted)">{e.note}</span>}</span> },
    { field: "shop_order.reference", header: "Order", body: (e: LedgerEntry) => (e.shop_order ? <Link href={`/dashboard/orders/${e.shop_order.id}`} className="font-mono text-xs font-semibold text-(--brand-ink) hover:underline">{e.shop_order.reference}</Link> : "") },
    { field: "amount", header: "Amount", body: (e: LedgerEntry) => <span className={`font-semibold tabular-nums ${e.amount < 0 ? "text-red-700 dark:text-red-300" : "text-emerald-700 dark:text-emerald-300"}`}>{e.amount < 0 ? "-" : "+"}{ugx(Math.abs(e.amount))}</span> },
  ];
  const exportColumns: ExportColumn<LedgerEntry>[] = [
    { header: "When", value: (e) => dateTime(e.created_at) }, { header: "What", value: (e) => e.kind }, { header: "Note", value: (e) => e.note ?? "" },
    { header: "Order", value: (e) => e.shop_order?.reference ?? "" }, { header: "Amount", value: (e) => e.amount },
  ];
  return (
    <PrimeReactDataTable<LedgerEntry> data={lines.data?.data ?? []} columns={columns} loading={lines.isPending || lines.isPlaceholderData}
      emptyMessage={search ? "No lines match." : "No money has moved yet. Each sale, fee and payout shows here."} headerContent={header} pagination={paging(lines.data?.meta.total ?? 0)}
      fileName={`${APP_NAME} ledger`} exportAll={{ fetchPage: (p: number, pp: number) => getShopLedger(shopId, { ...filters, page: p, per_page: pp }), columns: exportColumns }} />
  );
}

function PayoutLines({ shopId, page, pageSize, search, header, paging }: ListProps) {
  const filters = { "filter[search]": search || undefined };
  const payouts = useQuery({
    queryKey: ["shop-lines", shopId, "payouts", page, pageSize, search],
    queryFn: () => getShopPayouts(shopId, { ...filters, page, per_page: pageSize }),
    placeholderData: (previous) => previous,
  });
  const columns = [
    { field: "reference", header: "Payout", body: (p: Payout) => <span className="font-mono text-xs">{p.reference.slice(0, 8)}</span> },
    { field: "destination", header: "To", body: (p: Payout) => <span>{p.destination}<span className="block text-xs text-(--text-muted)">{p.gateway}{p.is_sandbox ? ", test" : ""}</span></span> },
    { field: "amount", header: "Amount", body: (p: Payout) => <span className="font-semibold">{ugx(p.amount)}<span className="block text-xs font-normal text-(--text-muted)">fee {ugx(p.fee)}</span></span> },
    { field: "status", header: "Status", body: (p: Payout) => <span><StatusTag status={p.status} raw />{p.failure_reason && <span className="block text-xs text-red-700">{p.failure_reason}</span>}</span> },
    { field: "created_at", header: "When", type: "date" as const, body: (p: Payout) => <span>{dateTime(p.created_at)}{p.paid_at && <span className="block text-xs text-(--text-muted)">Paid {dateTime(p.paid_at)}</span>}</span> },
  ];
  const exportColumns: ExportColumn<Payout>[] = [
    { header: "Payout", value: (p) => p.reference }, { header: "To", value: (p) => p.destination }, { header: "Through", value: (p) => p.gateway },
    { header: "Amount", value: (p) => p.amount }, { header: "Fee", value: (p) => p.fee }, { header: "Status", value: (p) => p.status },
    { header: "Asked", value: (p) => dateTime(p.created_at) }, { header: "Paid", value: (p) => dateTime(p.paid_at) }, { header: "Why it failed", value: (p) => p.failure_reason ?? "" },
  ];
  return (
    <PrimeReactDataTable<Payout> data={payouts.data?.data ?? []} columns={columns} loading={payouts.isPending || payouts.isPlaceholderData}
      emptyMessage={search ? "No payouts match." : "No payouts yet."} headerContent={header} pagination={paging(payouts.data?.meta.total ?? 0)}
      fileName={`${APP_NAME} payouts`} exportAll={{ fetchPage: (p: number, pp: number) => getShopPayouts(shopId, { ...filters, page: p, per_page: pp }), columns: exportColumns }} />
  );
}
