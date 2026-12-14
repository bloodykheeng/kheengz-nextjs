"use client";

import Image from "next/image";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useHydrated } from "@/hooks/useHydrated";
import { ugx } from "@/lib/format";
import { APP_NAME } from "@/lib/brand";
import { BuyerApiError, buyerApi } from "@/lib/storefront/buyer";
import { removeFromCart, setQuantity, tidyQuantity, useCart, type CartLine } from "@/lib/storefront/cart";
import { productPath, shopPath } from "@/lib/storefront/links";
import { inScope, useStoreHref, useStoreScope } from "@/lib/storefront/scope";
import type { QuoteLine } from "@/services/types/orders";

/**
 * The cart, shop by shop: what each costs now (the API prices it again, with any price break), what stops it (sold
 * out, only 2 left, no longer on sale), and the way to checkout. Delivery is worked out at checkout, once the
 * buyer says where.
 */
export default function CartPage() {
  const hydrated = useHydrated();
  const scope = useStoreScope();
  const href = useStoreHref();
  const everything = useCart();
  // Inside a shop, its own lines; the rest wait in the whole cart, said below (lib/storefront/scope.tsx).
  const cart = inScope(everything, scope);
  const elsewhere = everything.length - cart.length;
  const lines = cart.map((l) => ({ variant_id: l.variant_id, quantity: l.quantity }));
  const quote = useQuery({
    queryKey: ["quote", "cart", lines],
    queryFn: () => buyerApi.quote(lines, null, {}),
    enabled: lines.length > 0,
    placeholderData: (previous) => previous,
  });

  if (!hydrated) return <div className="mt-6 h-40 animate-pulse rounded-(--shop-radius) bg-black/5" aria-busy="true" />;

  const otherShops = scope.shop && elsewhere > 0 && (
    <p className="rounded-(--shop-radius-control) bg-black/5 p-3 text-sm text-black/70">
      You also have {elsewhere} {elsewhere === 1 ? "item" : "items"} from other shops.{" "}
      <Link href="/cart" className="font-semibold text-(--shop-primary) underline">See your whole cart on {APP_NAME}</Link>
    </p>
  );

  if (cart.length === 0) {
    return (
      <div className="mt-6 space-y-3">
        <div className="rounded-(--shop-radius) border border-dashed border-black/20 bg-white p-8 text-center">
          <p className="text-lg font-semibold">{scope.shop ? `Nothing from ${scope.shop.name} in your cart.` : "Your cart is empty."}</p>
          <p className="mt-1 text-black/60">Find something you need, then tap Add to cart.</p>
          <Link href={href("/")} className="mt-4 inline-flex min-h-12 items-center rounded-(--shop-radius-control) bg-(--shop-primary) px-5 font-bold text-(--shop-on-primary)">Start shopping</Link>
        </div>
        {otherShops}
      </div>
    );
  }

  const priced = new Map<string, QuoteLine>((quote.data?.shops ?? []).flatMap((s) => s.items).map((i) => [i.variant_id, i]));
  const missing = new Set(quote.data?.missing ?? []);
  const shops = Array.from(cart.reduce((map, line) => map.set(line.shop_slug, [...(map.get(line.shop_slug) ?? []), line]), new Map<string, CartLine[]>()));
  const blocked = cart.some((l) => missing.has(l.variant_id) || !!priced.get(l.variant_id)?.problem);
  const itemsTotal = quote.data?.items_total ?? cart.reduce((sum, l) => sum + l.price * Number(l.quantity), 0);

  return (
    <div className="mt-6 space-y-5">
      {quote.isError && (
        <p className="flex flex-wrap items-center justify-between gap-2 rounded-(--shop-radius-control) bg-red-50 p-3 text-sm text-red-800" role="alert">
          {quote.error instanceof BuyerApiError ? quote.error.message : "We could not check today's prices."}
          <button type="button" onClick={() => void quote.refetch()} className="min-h-11 font-semibold underline">Try again</button>
        </p>
      )}
      {shops.map(([slug, shopLines]) => (
        <section key={slug} className="rounded-(--shop-radius) border border-black/10 bg-white" aria-labelledby={`cart-${slug}`}>
          <h2 id={`cart-${slug}`} className="border-b border-black/10 px-4 py-3 font-bold sm:px-5">
            <Link href={shopPath(slug)} className="hover:underline">{shopLines[0].shop_name}</Link>
          </h2>
          <ul className="divide-y divide-black/5">
            {shopLines.map((line) => <Line key={line.variant_id} line={line} priced={priced.get(line.variant_id)} gone={missing.has(line.variant_id)} />)}
          </ul>
        </section>
      ))}

      <div className="rounded-(--shop-radius) border border-black/10 bg-white p-4 sm:p-5">
        <div className="flex justify-between text-lg font-bold"><span>Items</span><span>{ugx(itemsTotal)}</span></div>
        <p className="mt-1 text-sm text-black/60">Delivery is added at checkout, once you choose your area. Pay when you get your things.</p>
        {blocked && <p className="mt-3 rounded-(--shop-radius-control) bg-amber-50 p-3 text-sm text-amber-900" role="status">Some items need a change before you check out: see the notes above.</p>}
        <Link href={href("/checkout")} aria-disabled={blocked} tabIndex={blocked ? -1 : undefined}
          className={`mt-4 flex min-h-12 w-full items-center justify-center rounded-(--shop-radius-control) px-5 font-bold ${blocked ? "pointer-events-none bg-black/10 text-black/45" : "bg-(--shop-primary) text-(--shop-on-primary) hover:bg-(--shop-primary-dark)"}`}>
          Check out
        </Link>
        <Link href={href("/")} className="mt-2 flex min-h-11 items-center justify-center text-sm font-semibold text-(--shop-primary) hover:underline">Keep shopping</Link>
      </div>
      {otherShops}
    </div>
  );
}

function Line({ line, priced, gone }: { line: CartLine; priced: QuoteLine | undefined; gone: boolean }) {
  const step = line.unit.allows_decimals ? 0.5 : 1;
  const quantity = Number(line.quantity);
  const change = (next: number) => {
    if (next > 0) setQuantity(line.variant_id, tidyQuantity(next));
  };
  const unitWord = quantity === 1 ? line.unit.name : line.unit.plural;
  const problem = gone ? "No longer on sale." : priced?.problem ? priced.problem.charAt(0).toUpperCase() + priced.problem.slice(1) : null;

  return (
    <li className="flex gap-3 px-4 py-3 sm:px-5">
      <Link href={productPath(line.shop_slug, line.product_slug)} className="relative h-20 w-20 shrink-0 overflow-hidden rounded-(--shop-radius-control) bg-black/5">
        {line.photo_url && <Image src={line.photo_url} alt="" fill sizes="80px" className="object-cover" />}
      </Link>
      <div className="min-w-0 flex-1">
        <Link href={productPath(line.shop_slug, line.product_slug)} className="font-semibold hover:underline">{line.product_name}</Link>
        {line.label && <p className="text-sm text-black/60">{line.label}</p>}
        <p className="text-sm text-black/60">
          {ugx(priced?.unit_price ?? line.price)} a {line.unit.name}
          {priced && priced.unit_price < priced.regular_unit_price && <span className="ml-1 font-semibold text-emerald-700">(bulk price)</span>}
        </p>
        <div className="mt-2 flex items-center gap-2">
          <div className="flex items-center rounded-(--shop-radius-control) border border-black/15">
            <button type="button" onClick={() => change(quantity - step)} disabled={quantity <= step} className="h-11 w-11 text-lg disabled:text-black/25" aria-label={`One ${line.unit.name} less`}>-</button>
            <input type="number" inputMode={line.unit.allows_decimals ? "decimal" : "numeric"} min={step} step={line.unit.allows_decimals ? "any" : 1} value={line.quantity}
              onChange={(e) => { const n = Number(e.target.value); if (Number.isFinite(n) && n > 0) change(line.unit.allows_decimals ? n : Math.round(n)); }}
              className="h-11 w-16 border-x border-black/15 text-center" aria-label={`How many ${line.unit.plural}`} />
            <button type="button" onClick={() => change(quantity + step)} className="h-11 w-11 text-lg" aria-label={`One ${line.unit.name} more`}>+</button>
          </div>
          <span className="text-sm text-black/60">{unitWord}</span>
          <button type="button" onClick={() => removeFromCart([line.variant_id])} className="ml-auto inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-black/60 hover:text-red-700" aria-label={`Remove ${line.product_name}`}>
            <span className="pi pi-trash" aria-hidden /> <span className="hidden sm:inline">Remove</span>
          </button>
        </div>
        {problem && <p className="mt-1 text-sm font-medium text-red-700" role="status">{problem}</p>}
      </div>
      <p className="hidden font-semibold sm:block">{ugx(priced?.line_total ?? Math.round(line.price * quantity))}</p>
    </li>
  );
}
