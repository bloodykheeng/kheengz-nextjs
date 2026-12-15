"use client";

import { useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useHydrated } from "@/hooks/useHydrated";
import { ugx } from "@/lib/format";
import { isValidPhone, toPhoneDigits } from "@/lib/phone";
import { BuyerApiError, buyerApi, rememberOrder, setBuyerToken, useBuyerToken } from "@/lib/storefront/buyer";
import { removeFromCart, useCart } from "@/lib/storefront/cart";
import { inScope, useStoreHref, useStoreScope } from "@/lib/storefront/scope";
import { visitSource } from "@/components/storefront/VisitSource";
import { newUlid } from "@/lib/ulid";
import type { Gateway } from "@/services/types/money";
import PlaceSearch from "@/components/storefront/orders/PlaceSearch";
import type { BuyerProfile, CartLineInput, Fulfilment, MarketplacePaymentMethod, QuoteShop, ShopChoice } from "@/services/types/orders";

const field = "min-h-12 w-full rounded-(--shop-radius-control) border border-black/15 bg-white px-3 text-base outline-none focus:border-(--shop-primary) focus:ring-2 focus:ring-(--shop-primary)/25";

/** `?buy=<variant>:<quantity>` (Buy now) checks out that one line; otherwise the cart, inside a shop only its lines. */
function useLines(): { lines: CartLineInput[]; fromCart: boolean } {
  const buy = useSearchParams().get("buy");
  const cart = inScope(useCart(), useStoreScope());
  if (buy) {
    const [variant_id, quantity] = buy.split(":");
    if (variant_id && Number(quantity) > 0) return { lines: [{ variant_id, quantity }], fromCart: false };
  }
  return { lines: cart.map((l) => ({ variant_id: l.variant_id, quantity: l.quantity })), fromCart: true };
}

export default function Checkout() {
  const hydrated = useHydrated();
  const href = useStoreHref();
  const token = useBuyerToken();
  const { lines, fromCart } = useLines();
  const me = useQuery({ queryKey: ["buyer", token], queryFn: buyerApi.me, enabled: !!token, retry: false });

  if (!hydrated) return <div className="mt-6 h-64 animate-pulse rounded-(--shop-radius) bg-black/5" aria-busy="true" />;
  if (lines.length === 0) {
    return (
      <div className="mt-6 rounded-(--shop-radius) border border-dashed border-black/20 bg-white p-8 text-center">
        <p className="text-lg font-semibold">Nothing to check out.</p>
        <Link href={href("/")} className="mt-4 inline-flex min-h-12 items-center rounded-(--shop-radius-control) bg-(--shop-primary) px-5 font-bold text-(--shop-on-primary)">Start shopping</Link>
      </div>
    );
  }

  return (
    <div className="mt-6 space-y-5">
      <CheckoutForm lines={lines} fromCart={fromCart} profile={token ? me.data ?? null : null} />
    </div>
  );
}

function Step({ number, title, children, muted = false }: { number: number; title: string; children: ReactNode; muted?: boolean }) {
  return (
    <section className={`rounded-(--shop-radius) border border-black/10 bg-white p-4 sm:p-5 ${muted ? "opacity-60" : ""}`} aria-labelledby={`step-${number}`}>
      <h2 id={`step-${number}`} className="mb-3 flex items-center gap-2 font-bold">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-(--shop-primary) text-sm text-(--shop-on-primary)" aria-hidden>{number}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

function CheckoutForm({ lines, fromCart, profile }: { lines: CartLineInput[]; fromCart: boolean; profile: BuyerProfile | null }) {
  const router = useRouter();
  const href = useStoreHref();
  const last = profile?.addresses[0] ?? null;
  const [checkoutId] = useState(newUlid);
  const [addressId, setAddressId] = useState<string | "new">(last?.id ?? "new");
  const [area, setArea] = useState<{ id: string; label: string } | null>(last ? { id: last.delivery_area_id, label: last.area } : null);
  const areaId = area?.id ?? null;
  const [street, setStreet] = useState(last?.street ?? "");
  const [directions, setDirections] = useState(last?.directions ?? "");
  const [name, setName] = useState(profile?.name ?? "");
  const [email, setEmail] = useState(profile?.email ?? "");
  const [note, setNote] = useState("");
  // No code to buy (D47): the phone is typed, unless this browser confirmed one before (D40) and keeps using it.
  const [phone, setPhone] = useState("");
  const phoneOk = !!profile || isValidPhone(toPhoneDigits(phone));
  const [choices, setChoices] = useState<Record<string, ShopChoice>>({});
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState<BuyerApiError | null>(null);
  const [gateway, setGateway] = useState<Gateway | null>(null);
  const [payPhone, setPayPhone] = useState("");

  // When a buyer becomes known (the phone confirmed, or another number), their last details fill what is still
  // empty. Never a remount: whatever the buyer typed before confirming stays. Adjusted during render, not in an
  // effect (react.dev, "Adjusting some state when a prop changes").
  const [known, setKnown] = useState(profile?.phone ?? null);
  if ((profile?.phone ?? null) !== known) {
    setKnown(profile?.phone ?? null);
    const saved = profile?.addresses[0];
    if (saved && !areaId && !street) {
      setAddressId(saved.id);
      setArea({ id: saved.delivery_area_id, label: saved.area });
      setStreet(saved.street ?? "");
      setDirections(saved.directions ?? "");
    }
    if (profile && !name) setName(profile.name ?? "");
    if (profile && !email) setEmail(profile.email ?? "");
  }

  const quote = useQuery({
    queryKey: ["quote", lines, areaId, choices],
    queryFn: () => buyerApi.quote(lines, areaId, choices),
    placeholderData: (previous) => previous,
  });

  const shops = quote.data?.shops ?? [];
  const delivering = shops.some((s) => s.fulfilment === "Delivery");
  const wantsDelivery = shops.some((s) => s.delivery.available || choices[s.shop.id]?.fulfilment === "Delivery") || !areaId;
  // Paid online now: one payment, one way, for every part paid online (D41).
  const payOnline = quote.data?.pay_online ?? null;
  const onlineMethod = shops.find((s) => s.payment_method !== "Pay on delivery")?.payment_method ?? null;
  const wallet = gateway && payOnline?.gateways.includes(gateway) ? gateway : payOnline?.gateways[0] ?? null;
  const payReady = onlineMethod !== "Mobile Money" || !!wallet;
  const ready = phoneOk && !!quote.data?.can_place && payReady && name.trim().length >= 2 && (!delivering || street.trim().length > 0) && !quote.isFetching;

  const choose = (shopId: string, fulfilment: Fulfilment) => setChoices((c) => ({ ...c, [shopId]: { ...c[shopId], fulfilment } }));
  const choosePay = (shopId: string, method: MarketplacePaymentMethod) => setChoices((c) => ({ ...c, [shopId]: { ...c[shopId], payment_method: method } }));
  const pickAddress = (id: string) => {
    setAddressId(id);
    const saved = profile?.addresses.find((a) => a.id === id);
    if (saved) {
      setArea({ id: saved.delivery_area_id, label: saved.area });
      setStreet(saved.street ?? "");
      setDirections(saved.directions ?? "");
    }
  };

  const place = async () => {
    setPlacing(true);
    setError(null);
    try {
      const params = new URLSearchParams(window.location.search);
      const placed = await buyerApi.place({
        checkout_id: checkoutId,
        name: name.trim(),
        phone: profile ? null : toPhoneDigits(phone),
        email: email.trim() || null,
        delivery_area_id: delivering ? areaId : null,
        street: delivering ? street.trim() : null,
        directions: delivering ? directions.trim() || null : null,
        note: note.trim() || null,
        lines,
        shops: Object.fromEntries(shops.map((s) => [s.shop.id, { fulfilment: s.fulfilment, payment_method: s.payment_method }])),
        source: params.get("source") ?? visitSource(),
        referrer: document.referrer || null,
        gateway: onlineMethod === "Mobile Money" ? wallet : null,
        pay_phone: onlineMethod === "Mobile Money" ? payPhone.trim() || null : null,
      });
      // This browser keeps the order's key, so the order page opens without a code (D47).
      rememberOrder(placed.data.number, checkoutId);
      if (fromCart) removeFromCart(lines.map((l) => l.variant_id));
      // Card: on to MarzPay's card page, which comes back to the order. Otherwise the order, where the prompt is waited for.
      const card = placed.data.payment?.status === "Pending" ? placed.data.payment.redirect_url : null;
      if (card) window.location.assign(card);
      else router.replace(href(`/orders/${placed.data.number}?placed=1`));
    } catch (e) {
      setError(e instanceof BuyerApiError ? e : new BuyerApiError("Something went wrong. Try again.", 0));
      void quote.refetch();
      setPlacing(false);
    }
  };

  return (
    <>
      <Step number={1} title="Your phone">
        {profile ? (
          <p className="flex flex-wrap items-center justify-between gap-2">
            <span><span className="pi pi-check-circle mr-2 text-emerald-700" aria-hidden />{profile.phone}</span>
            <button type="button" onClick={() => setBuyerToken(null)} className="min-h-11 text-sm font-semibold text-(--shop-primary) hover:underline">Use another number</button>
          </p>
        ) : (
          <label className="block text-sm font-semibold">Phone number <span className="text-red-700">*</span>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" autoComplete="tel" maxLength={20} placeholder="Enter your phone number"
              className={`${field} mt-1 font-normal`} aria-invalid={!!error?.field("phone") || (phone.trim() !== "" && !phoneOk)} />
            <span className="mt-1 block font-normal text-black/60">The rider calls it, and the order number comes by SMS. No account, no code.</span>
          </label>
        )}
        {(error?.field("phone") || (phone.trim() !== "" && !phoneOk)) && (
          <p className="mt-1 text-sm text-red-700">{error?.field("phone") ?? "Enter your whole phone number: 10 digits starting with 07, or with the country code."}</p>
        )}
      </Step>

      <Step number={2} title="Where to?">
        {profile && profile.addresses.length > 0 && (
          <fieldset className="mb-4 space-y-2">
            <legend className="sr-only">Your addresses</legend>
            {profile.addresses.map((a) => (
              <Choice key={a.id} name="address" checked={addressId === a.id} onChange={() => pickAddress(a.id)} title={a.area} detail={[a.street, a.directions].filter(Boolean).join(". ")} />
            ))}
            <Choice name="address" checked={addressId === "new"} onChange={() => { setAddressId("new"); setStreet(""); setDirections(""); }} title="Somewhere else" />
          </fieldset>
        )}
        {(addressId === "new" || !profile?.addresses.length) && (
          <div className="grid gap-3">
            <PlaceSearch value={area} onChange={(p) => setArea(p ? { id: p.id, label: p.label } : null)} />
            <label className="block text-sm font-semibold">Street, building or landmark{delivering && <span className="text-red-700"> *</span>}
              <input value={street} onChange={(e) => setStreet(e.target.value)} maxLength={160} placeholder="Enter the street, plot or building" className={`${field} mt-1 font-normal`} autoComplete="street-address" aria-invalid={!!error?.field("street")} />
            </label>
            {error?.field("street") && <p className="text-sm text-red-700">{error.field("street")}</p>}
            <label className="block text-sm font-semibold">Directions for the rider <span className="font-normal text-black/55">(optional)</span>
              <input value={directions} onChange={(e) => setDirections(e.target.value)} maxLength={300} placeholder="Enter directions for the rider" className={`${field} mt-1 font-normal`} />
            </label>
          </div>
        )}
        {!wantsDelivery && <p className="mt-2 text-sm text-black/60">Everything here is collected from the shop.</p>}
      </Step>

      <Step number={3} title={shops.length > 1 ? `From ${shops.length} shops` : "Your order"}>
        {quote.isPending ? (
          <div className="h-32 animate-pulse rounded-(--shop-radius-control) bg-black/5" aria-busy="true" />
        ) : quote.isError ? (
          <p className="text-red-700" role="alert">{quote.error instanceof BuyerApiError ? quote.error.message : "We could not price your order. Try again."}</p>
        ) : (
          <div className="space-y-4">
            {(quote.data?.missing.length ?? 0) > 0 && <p className="rounded-(--shop-radius-control) bg-red-50 p-3 text-sm text-red-800">Some items are no longer on sale. <Link href={href("/cart")} className="font-semibold underline">Remove them in your cart</Link>.</p>}
            {shops.map((s) => <ShopPart key={s.shop.id} part={s} picked={quote.isFetching ? choices[s.shop.id] : undefined} choose={(f) => choose(s.shop.id, f)} choosePay={(m) => choosePay(s.shop.id, m)} />)}
          </div>
        )}
      </Step>

      {payOnline && payOnline.total > 0 && onlineMethod && (
        <Step number={4} title={`Paying ${ugx(payOnline.total)} now`}>
          {onlineMethod === "Mobile Money" ? (
            <div className="space-y-3">
              {payOnline.gateways.length > 1 && (
                <fieldset className="grid gap-2 sm:grid-cols-2">
                  <legend className="mb-1 text-sm font-semibold">Pay through</legend>
                  {payOnline.gateways.map((g) => <Choice key={g} name="gateway" checked={wallet === g} onChange={() => setGateway(g)} title={g} detail="MTN or Airtel" />)}
                </fieldset>
              )}
              <label className="block text-sm font-semibold">Mobile Money number to prompt
                <input value={payPhone} onChange={(e) => setPayPhone(e.target.value)} inputMode="tel" autoComplete="tel" maxLength={20}
                  placeholder={profile?.phone ?? (phone || "Enter your phone number")} className={`${field} mt-1 font-normal`} aria-invalid={!!error?.field("phone")} />
                <span className="mt-1 block font-normal text-black/60">Leave it empty to use {profile?.phone ?? (phone || "your number")}.</span>
              </label>
            </div>
          ) : (
            <p className="text-sm text-black/75">You go to MarzPay&apos;s secure card page to pay, then come back to your order.</p>
          )}
          {payOnline.sandbox && <p className="mt-3 rounded-(--shop-radius-control) bg-amber-50 p-3 text-sm text-amber-900">Test mode: no money moves. You approve or decline the payment on the next screen.</p>}
        </Step>
      )}

      <Step number={payOnline && payOnline.total > 0 ? 5 : 4} title="Your details">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm font-semibold">Your name <span className="text-red-700">*</span>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} autoComplete="name" className={`${field} mt-1 font-normal`} aria-invalid={!!error?.field("name")} />
          </label>
          <label className="block text-sm font-semibold">Email <span className="font-normal text-black/55">(optional, for a receipt)</span>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={255} autoComplete="email" className={`${field} mt-1 font-normal`} aria-invalid={!!error?.field("email")} />
          </label>
        </div>
        <label className="mt-3 block text-sm font-semibold">A note for the shop <span className="font-normal text-black/55">(optional)</span>
          <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} rows={2} className={`${field} mt-1 py-2 font-normal`} />
        </label>
      </Step>

      <div className="sticky bottom-0 z-10 -mx-4 border-t border-black/10 bg-white/95 px-4 py-4 backdrop-blur sm:static sm:mx-0 sm:rounded-(--shop-radius) sm:border sm:p-5">
        <div className="flex justify-between text-sm"><span>Items</span><span>{ugx(quote.data?.items_total ?? 0)}</span></div>
        <div className="flex justify-between text-sm"><span>Delivery</span><span>{quote.data?.delivery_total ? ugx(quote.data.delivery_total) : "Free"}</span></div>
        <div className="mt-1 flex justify-between text-lg font-bold"><span>Total</span><span>{ugx(quote.data?.total ?? 0)}</span></div>
        {payOnline && payOnline.total > 0 && payOnline.total < (quote.data?.total ?? 0) && (
          <p className="flex justify-between text-sm text-black/65"><span>Now {ugx(payOnline.total)}</span><span>On delivery {ugx((quote.data?.total ?? 0) - payOnline.total)}</span></p>
        )}
        {error && <p className="mt-2 rounded-(--shop-radius-control) bg-red-50 p-3 text-sm text-red-800" role="alert">{error.message}</p>}
        <button type="button" disabled={!ready || placing} onClick={() => void place()}
          className="mt-3 flex min-h-12 w-full items-center justify-center rounded-(--shop-radius-control) bg-(--shop-primary) px-5 font-bold text-(--shop-on-primary) hover:bg-(--shop-primary-dark) disabled:bg-black/10 disabled:text-black/45">
          {placing ? "Placing your order..." : payOnline && payOnline.total > 0 ? `Place order and pay ${ugx(payOnline.total)}` : `Place order${quote.data ? `, ${ugx(quote.data.total)}` : ""}`}
        </button>
        {!phoneOk && <p className="mt-2 text-center text-sm text-black/60">Enter your phone number first.</p>}
        {phoneOk && !ready && !placing && quote.data && !quote.data.can_place && <p className="mt-2 text-center text-sm text-black/60">Fix the notes above to go on.</p>}
        <p className="mt-2 text-center text-xs text-black/55">
          {payOnline && payOnline.total > 0
            ? onlineMethod === "Card" ? "You pay on the card page next. An order not paid within an hour is cancelled." : "Your phone gets a prompt to approve next. An order not paid within an hour is cancelled."
            : "Pay each shop when you get your things. You can cancel until the shop confirms."}
        </p>
      </div>
    </>
  );
}


function Choice({ name, checked, onChange, title, detail, disabled = false, aside }: { name: string; checked: boolean; onChange: () => void; title: string; detail?: string | null; disabled?: boolean; aside?: ReactNode }) {
  return (
    <label className={`flex min-h-12 cursor-pointer items-start gap-3 rounded-(--shop-radius-control) border p-3 ${checked ? "border-(--shop-primary) bg-(--shop-primary-soft)" : "border-black/15"} ${disabled ? "cursor-not-allowed opacity-55" : ""}`}>
      <input type="radio" name={name} checked={checked} onChange={onChange} disabled={disabled} className="mt-1 h-4 w-4 accent-(--shop-primary)" />
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{title}</span>
        {detail && <span className="block text-sm text-black/60">{detail}</span>}
      </span>
      {aside && <span className="text-sm font-semibold">{aside}</span>}
    </label>
  );
}

/** How a way to pay reads to the buyer. */
function payLabel(method: MarketplacePaymentMethod, fulfilment: Fulfilment | null): { title: string; detail: string } {
  switch (method) {
    case "Pay on delivery":
      return fulfilment === "Collect"
        ? { title: "Pay when I collect", detail: "Cash or Mobile Money at the shop." }
        : { title: "Pay on delivery", detail: "Cash or Mobile Money to the rider." };
    case "Mobile Money":
      return { title: "Pay now by Mobile Money", detail: "MTN or Airtel. A prompt comes to your phone." };
    case "Card":
      return { title: "Pay now by card", detail: "Visa or Mastercard, on MarzPay's secure page." };
  }
}

function ShopPart({ part, picked, choose, choosePay }: { part: QuoteShop; picked?: ShopChoice; choose: (f: Fulfilment) => void; choosePay: (m: MarketplacePaymentMethod) => void }) {
  // While the new quote is on its way the buyer's tap shows at once, never springing back to the old answer; the
  // quote then has the last word (a way the shop cannot take comes back unpicked).
  const fulfilment = picked?.fulfilment ?? part.fulfilment;
  const method = picked?.payment_method ?? part.payment_method;
  // Pay on delivery is always shown, with why when it cannot be; the online ways only where the shop takes them.
  const ways = part.payment_methods.filter((m) => m.available || m.method === "Pay on delivery" || m.method === method);
  return (
    <div className="rounded-(--shop-radius-control) border border-black/10" style={{ borderTop: `4px solid ${part.shop.primary}` }}>
      <p className="border-b border-black/10 px-3 py-2 font-bold">{part.shop.name}</p>
      <ul className="divide-y divide-black/5 px-3">
        {part.items.map((item) => (
          <li key={item.variant_id} className="flex gap-3 py-2.5 text-sm">
            <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-(--shop-radius-control) bg-black/5">
              {item.photo_url && <Image src={item.photo_url} alt="" fill sizes="48px" className="object-cover" />}
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{item.product_name}{item.variant_label && <span className="font-normal text-black/60">, {item.variant_label}</span>}</p>
              <p className="text-black/60">{item.quantity} {Number(item.quantity) === 1 ? item.unit.name : item.unit.plural} x {ugx(item.unit_price)}</p>
              {item.problem && <p className="font-medium text-red-700">{item.problem.charAt(0).toUpperCase() + item.problem.slice(1)}</p>}
            </div>
            <p className="font-semibold">{ugx(item.line_total)}</p>
          </li>
        ))}
      </ul>
      <fieldset className="space-y-2 border-t border-black/10 p-3">
        <legend className="sr-only">How {part.shop.name} gets it to you</legend>
        <Choice name={`fulfilment-${part.shop.id}`} checked={fulfilment === "Delivery"} onChange={() => choose("Delivery")} disabled={!part.delivery.available}
          title="Deliver to me" detail={part.delivery.available ? `By boda. ${part.delivery.usual_time ?? ""}` : part.delivery.reason} aside={part.delivery.available ? ugx(part.delivery.fee) : null} />
        <Choice name={`fulfilment-${part.shop.id}`} checked={fulfilment === "Collect"} onChange={() => choose("Collect")} disabled={!part.collect.available}
          title="I will collect" detail={part.collect.available ? (part.location ? `${part.location.name}, ${part.location.address}, ${part.location.area}${part.location.opening_hours ? `. ${part.location.opening_hours}` : ""}` : null) : part.collect.reason} aside={part.collect.available ? "Free" : null} />
      </fieldset>
      {fulfilment ? (
        <fieldset className="space-y-2 border-t border-black/10 p-3">
          <legend className="mb-1 text-sm font-semibold">How to pay {part.shop.name}</legend>
          {ways.map((m) => {
            const label = payLabel(m.method, fulfilment);
            return <Choice key={m.method} name={`pay-${part.shop.id}`} checked={method === m.method} onChange={() => choosePay(m.method)} disabled={!m.available}
              title={label.title} detail={m.available ? label.detail : m.reason} />;
          })}
        </fieldset>
      ) : (
        <p className="border-t border-black/10 p-3 text-sm text-black/60">Choose how to get it first.</p>
      )}
      {part.problems.filter((p) => !part.items.some((i) => i.problem && p.endsWith(i.problem))).map((p) => (
        <p key={p} className="border-t border-black/10 bg-amber-50 px-3 py-2 text-sm text-amber-900">{p}</p>
      ))}
      <p className="flex justify-between border-t border-black/10 px-3 py-2 font-bold"><span>{part.shop.name} total</span><span>{ugx(part.total)}</span></p>
    </div>
  );
}
