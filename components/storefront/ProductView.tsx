"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import { ZoomablePhoto } from "@/components/common/PhotoLightbox";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ShareButtons from "./ShareButtons";
import { Price } from "./ProductCard";
import { ugx } from "@/lib/format";
import { addToCart, tidyQuantity, type CartLine } from "@/lib/storefront/cart";
import { categoryPath, sectionPath, whatsAppUrl } from "@/lib/storefront/links";
import { useStoreHref, useStoreScope } from "@/lib/storefront/scope";
import type { StoreProduct, StoreVariant } from "@/services/types/storefront";

/** The price for one unit at a quantity: the deepest price break the quantity reaches (D17). */
function unitPriceAt(variant: StoreVariant, quantity: number): number {
  const reached = variant.price_breaks.filter((b) => quantity >= b.min_quantity).sort((a, b) => b.min_quantity - a.min_quantity)[0];
  return reached?.unit_price ?? variant.price;
}

const STOCK_STYLE: Record<StoreVariant["stock"]["state"], string> = {
  "In stock": "text-emerald-700",
  "Few left": "text-amber-700",
  "Sold out": "text-red-700",
};

/**
 * A product page's working part: photos, the choice of variant, quantity with its price break, what is in stock,
 * and buying: Buy now goes straight to checkout with this line, Add to cart keeps it in the browser's cart (D33).
 * A question still goes to the shop on WhatsApp.
 */
export default function ProductView({ product, url }: { product: StoreProduct; url: string }) {
  const scope = useStoreScope();
  const href = useStoreHref();
  const hasOptions = product.options.length > 0;
  const [chosen, setChosen] = useState<string[]>(() => product.variants[0]?.option_values ?? []);
  const [variantId, setVariantId] = useState(product.variants[0]?.id ?? "");
  const variant = useMemo(
    () => (hasOptions ? product.variants.find((v) => v.option_values.every((value, i) => value === chosen[i])) : product.variants.find((v) => v.id === variantId)) ?? null,
    [hasOptions, product.variants, chosen, variantId],
  );

  const [quantityText, setQuantityText] = useState("1");
  const decimals = variant?.unit.allows_decimals ?? false;
  const quantity = Number(quantityText);
  const quantityOk = Number.isFinite(quantity) && quantity > 0 && (decimals || Number.isInteger(quantity));

  const photos = product.photos;
  const variantPhoto = variant ? photos.findIndex((p) => p.variant_id === variant.id) : -1;
  const [photoIndex, setPhotoIndex] = useState(0);
  const shown = photos[variantPhoto >= 0 && photoIndex === 0 ? variantPhoto : photoIndex] ?? null;

  const unitPrice = variant && quantityOk ? unitPriceAt(variant, quantity) : variant?.price ?? 0;
  const soldOut = variant?.stock.state === "Sold out";
  const tooMany = variant?.stock.left != null && variant.stock.state === "Few left" && quantity > variant.stock.left;
  const unitWord = (v: StoreVariant, n: number) => (n === 1 ? v.unit.name : v.unit.plural);

  const canBuy = !!variant && quantityOk && !soldOut;
  const ask = variant ? whatsAppUrl(product.shop.phone, `Hello ${product.shop.name}, I have a question about ${product.name}${variant.label ? ` (${variant.label})` : ""}:\n${url}`) : null;

  // The cart keeps what to draw it with; checkout prices it again on the server (docs/orders.md).
  const router = useRouter();
  const [added, setAdded] = useState<"added" | "full" | null>(null);
  const line = (): CartLine | null => variant && canBuy ? {
    variant_id: variant.id,
    quantity: tidyQuantity(quantity),
    product_name: product.name,
    product_slug: product.slug,
    label: variant.label,
    shop_slug: product.shop.slug,
    shop_name: product.shop.name,
    unit: variant.unit,
    price: variant.price,
    photo_url: photos.find((p) => p.variant_id === variant.id)?.thumb_url ?? photos[0]?.thumb_url ?? null,
  } : null;
  const add = () => {
    const next = line();
    if (next) setAdded(addToCart(next) ? "added" : "full");
  };
  // Buy now skips the cart: checkout for this one line, the cart left as it was.
  const buyNow = () => {
    const next = line();
    if (next) router.push(href(`/checkout?buy=${encodeURIComponent(`${next.variant_id}:${next.quantity}`)}`));
  };

  // Which values of an option can still be had with the others as chosen (a red that exists only in 10 L).
  const available = (optionIndex: number, value: string) =>
    product.variants.some((v) => v.option_values[optionIndex] === value && v.option_values.every((other, i) => i === optionIndex || other === chosen[i]));

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <div>
        <div className="relative aspect-square overflow-hidden rounded-(--shop-radius) bg-(--shop-primary-soft)">
          {shown ? (
            <ZoomablePhoto photos={photos.map((p) => ({ src: p.url, alt: product.name }))} start={Math.max(0, photos.findIndex((p) => p.id === shown.id))} label={`See the photos of ${product.name} full screen`} className="absolute inset-0">
              <Image src={shown.url} alt={product.name} fill priority sizes="(min-width: 1024px) 50vw, 100vw" className="object-contain" />
            </ZoomablePhoto>
          ) : (
            <span className="flex h-full items-center justify-center text-5xl text-(--shop-primary)/30" aria-hidden><span className="pi pi-image" /></span>
          )}
        </div>
        {photos.length > 1 && (
          <ul className="mt-3 flex gap-2 overflow-x-auto pb-1">
            {photos.map((p, i) => (
              <li key={p.id}>
                <button type="button" onClick={() => setPhotoIndex(i)} aria-label={`Photo ${i + 1} of ${photos.length}`} aria-pressed={shown?.id === p.id}
                  className={`relative block h-16 w-16 overflow-hidden rounded-(--shop-radius-control) border-2 ${shown?.id === p.id ? "border-(--shop-primary)" : "border-transparent"}`}>
                  <Image src={p.thumb_url} alt="" fill sizes="64px" className="object-cover" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <p className="text-sm text-black/55">
          {/* Inside a shop the category is said, not linked: its page is the whole marketplace, a door out of the shop. */}
          {scope.shop ? product.category.path : <Link href={categoryPath(product.category.slug)} className="hover:underline">{product.category.path}</Link>}
        </p>
        <h1 className="shop-heading mt-1 text-2xl font-bold leading-tight sm:text-3xl">{product.name}</h1>
        {variant && <Price price={unitPrice} was={variant.was_price && variant.was_price > unitPrice ? variant.was_price : null} className="mt-3 text-2xl" />}
        {variant && <p className="text-sm text-black/55">per {variant.unit.name}</p>}

        {hasOptions ? (
          product.options.map((option, oi) => (
            <fieldset key={option.name} className="mt-5">
              <legend className="text-sm font-semibold">{option.name}: <span className="font-normal text-black/65">{chosen[oi]}</span></legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {option.values.map((value) => {
                  const on = chosen[oi] === value;
                  const can = available(oi, value);
                  return (
                    <button key={value} type="button" aria-pressed={on}
                      onClick={() => {
                        const next = [...chosen];
                        next[oi] = value;
                        // A value whose combination does not exist moves the others to the first that does.
                        const match = product.variants.find((v) => v.option_values.every((x, i) => x === next[i])) ?? product.variants.find((v) => v.option_values[oi] === value);
                        setChosen(match ? match.option_values : next);
                        setPhotoIndex(0);
                      }}
                      className={`min-h-11 rounded-(--shop-radius-control) border px-4 text-sm font-medium ${on ? "border-(--shop-primary) bg-(--shop-primary-soft) text-(--shop-primary)" : "border-black/15 hover:border-black/40"} ${can ? "" : "text-black/35 line-through"}`}>
                      {value}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ))
        ) : product.variants.length > 1 ? (
          <fieldset className="mt-5">
            <legend className="text-sm font-semibold">Choose</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {product.variants.map((v) => (
                <button key={v.id} type="button" aria-pressed={v.id === variantId} onClick={() => { setVariantId(v.id); setPhotoIndex(0); }}
                  className={`min-h-11 rounded-(--shop-radius-control) border px-4 text-sm font-medium ${v.id === variantId ? "border-(--shop-primary) bg-(--shop-primary-soft) text-(--shop-primary)" : "border-black/15 hover:border-black/40"}`}>
                  {v.label || `${ugx(v.price)} a ${v.unit.name}`}
                </button>
              ))}
            </div>
          </fieldset>
        ) : null}

        {variant ? (
          <>
            <p className={`mt-5 text-sm font-semibold ${STOCK_STYLE[variant.stock.state]}`} role="status">
              {variant.stock.state === "Few left" && variant.stock.left !== null ? `Only ${variant.stock.left} ${unitWord(variant, variant.stock.left)} left` : variant.stock.state}
            </p>

            {variant.price_breaks.length > 0 && (
              <div className="mt-4 rounded-(--shop-radius) bg-(--shop-primary-soft) p-4">
                <p className="text-sm font-semibold text-(--shop-primary)">Buy more, pay less</p>
                <ul className="mt-2 space-y-1 text-sm">
                  {variant.price_breaks.map((b) => (
                    <li key={b.min_quantity} className="flex justify-between gap-4">
                      <span>{b.min_quantity} {unitWord(variant, b.min_quantity)} or more</span>
                      <span className="font-semibold">{ugx(b.unit_price)} each</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="mt-5 flex flex-wrap items-end gap-3">
              <label className="text-sm font-semibold">
                Quantity
                <input type="number" inputMode={decimals ? "decimal" : "numeric"} min={decimals ? 0.001 : 1} step={decimals ? "any" : 1} value={quantityText}
                  onChange={(e) => setQuantityText(e.target.value)} aria-invalid={!quantityOk}
                  className="mt-1 block min-h-12 w-28 rounded-(--shop-radius-control) border border-black/15 px-3 text-base font-normal" />
              </label>
              {quantityOk && quantity !== 1 && <p className="pb-3 text-sm text-black/65">Total {ugx(Math.round(unitPrice * quantity))}</p>}
            </div>
            {!quantityOk && <p className="mt-1 text-sm text-red-700">{decimals ? "Enter how much you want." : `Use whole ${variant.unit.plural}.`}</p>}
            {tooMany && <p className="mt-1 text-sm text-amber-700">The shop has {variant.stock.left} now; ask them about more.</p>}

            {canBuy ? (
              <div className="mt-5 grid gap-2 sm:flex">
                <button type="button" onClick={buyNow} className="flex min-h-12 items-center justify-center gap-2 rounded-(--shop-radius-control) bg-(--shop-primary) px-6 font-bold text-(--shop-on-primary) hover:bg-(--shop-primary-dark)">
                  Buy now
                </button>
                <button type="button" onClick={add} className="flex min-h-12 items-center justify-center gap-2 rounded-(--shop-radius-control) border-2 border-(--shop-primary) px-6 font-bold text-(--shop-primary) hover:bg-(--shop-primary-soft)">
                  <span className="pi pi-cart-plus" aria-hidden /> Add to cart
                </button>
              </div>
            ) : (
              <span className="mt-5 flex min-h-12 w-full items-center justify-center rounded-(--shop-radius-control) bg-black/10 px-5 font-semibold text-black/45 sm:w-auto" aria-disabled>
                {soldOut ? "Sold out" : "Choose how many first"}
              </span>
            )}
            <p className="mt-2 min-h-5 text-sm" role="status">
              {added === "added" && <>Added to your cart. <Link href={href("/cart")} className="font-semibold text-(--shop-primary) underline">View cart</Link></>}
              {added === "full" && <span className="text-red-700">Your cart is full. Check out first, then add more.</span>}
            </p>
            {ask && (
              <a href={ask} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-black/70 hover:underline">
                <span className="pi pi-whatsapp" aria-hidden /> Ask {product.shop.name} on WhatsApp
              </a>
            )}
            {product.collect_only && <p className="mt-2 text-sm text-black/60"><span className="pi pi-shop mr-1 text-xs" aria-hidden />Collect from the shop: not delivered.</p>}
          </>
        ) : (
          <p className="mt-5 text-sm text-black/60">This choice is not available. Pick another.</p>
        )}

        {product.description && <p className="mt-8 whitespace-pre-line leading-relaxed text-black/75">{product.description}</p>}

        {product.details.length > 0 && (
          <dl className="mt-6 divide-y divide-black/10 rounded-(--shop-radius) border border-black/10 text-sm">
            {product.details.map((d) => (
              <div key={d.name} className="flex justify-between gap-4 px-4 py-2.5">
                <dt className="text-black/60">{d.name}</dt>
                <dd className="text-right font-medium">{d.value}</dd>
              </div>
            ))}
          </dl>
        )}

        {product.sections.length > 0 && (
          <p className="mt-6 flex flex-wrap gap-2 text-sm">
            {product.sections.map((s) => (
              <Link key={s.slug} href={sectionPath(product.shop.slug, s.slug)} className="inline-flex min-h-9 items-center rounded-full bg-(--shop-primary-soft) px-3 font-medium text-(--shop-primary) hover:underline">{s.name}</Link>
            ))}
          </p>
        )}

        <div className="mt-8 border-t border-black/10 pt-6">
          <ShareButtons url={url} title={product.name} />
        </div>
      </div>
    </div>
  );
}
