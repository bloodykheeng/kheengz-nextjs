import Link from "next/link";
import Image from "next/image";
import { ugx } from "@/lib/format";
import { productPath } from "@/lib/storefront/links";
import type { ProductCard as Card } from "@/services/types/storefront";

/** A price, and the old one struck through when it was higher. */
export function Price({ price, was, className = "" }: { price: number; was?: number | null; className?: string }) {
  return (
    <span className={`inline-flex flex-wrap items-baseline gap-x-2 ${className}`}>
      <span className="font-bold text-(--shop-primary)">{ugx(price)}</span>
      {was ? <s className="text-sm text-black/45">{ugx(was)}</s> : null}
    </span>
  );
}

/** One product in a grid or a row. `showShop` on the marketplace, where products of many shops sit together. */
export function ProductCard({ product, showShop = false, priority = false }: { product: Card; showShop?: boolean; priority?: boolean }) {
  const off = product.was_price ? Math.round((1 - product.price / product.was_price) * 100) : 0;
  return (
    <Link href={productPath(product.shop.slug, product.slug)} className="group flex min-w-0 flex-col">
      <span className="relative block aspect-square overflow-hidden rounded-(--shop-radius) bg-(--shop-primary-soft)">
        {product.cover ? (
          <Image
            src={product.cover.url}
            alt={product.name}
            fill
            sizes="(min-width: 1024px) 18vw, (min-width: 640px) 30vw, 46vw"
            priority={priority}
            className={`object-cover transition-transform duration-300 group-hover:scale-[1.03] ${product.in_stock ? "" : "opacity-60"}`}
          />
        ) : (
          <span className="flex h-full items-center justify-center text-3xl text-(--shop-primary)/40" aria-hidden>
            <span className="pi pi-image" />
          </span>
        )}
        {!product.in_stock ? (
          <span className="ink-fixed absolute left-2 top-2 rounded-(--shop-radius-control) bg-black/75 px-2 py-1 text-xs font-semibold text-white">Sold out</span>
        ) : off >= 5 ? (
          <span className="absolute left-2 top-2 rounded-(--shop-radius-control) bg-(--shop-accent) px-2 py-1 text-xs font-bold text-(--shop-on-accent)">{off}% off</span>
        ) : null}
      </span>
      <span className="mt-2 line-clamp-2 text-sm font-medium leading-snug text-black/85 group-hover:underline">{product.name}</span>
      <Price price={product.price} was={product.was_price} className="mt-1 text-sm" />
      {showShop && <span className="mt-0.5 truncate text-xs text-black/55">{product.shop.name}</span>}
    </Link>
  );
}

export function ProductGrid({ products, showShop = false }: { products: Card[]; showShop?: boolean }) {
  return (
    <ul className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {products.map((p, i) => (
        <li key={p.id} className="min-w-0">
          <ProductCard product={p} showShop={showShop} priority={i < 4} />
        </li>
      ))}
    </ul>
  );
}

/** A row that scrolls sideways on a phone and sits as a grid on a wide screen. */
export function ProductRow({ products, showShop = false }: { products: Card[]; showShop?: boolean }) {
  return (
    <ul className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 lg:grid-cols-4 xl:grid-cols-6">
      {products.map((p) => (
        <li key={p.id} className="w-[42%] shrink-0 snap-start sm:w-auto">
          <ProductCard product={p} showShop={showShop} />
        </li>
      ))}
    </ul>
  );
}

export function EmptyShelf({ title, body }: { title: string; body?: string }) {
  return (
    <div className="rounded-(--shop-radius) border border-dashed border-black/15 px-6 py-14 text-center">
      <span className="pi pi-shopping-bag text-3xl text-(--shop-primary)/50" aria-hidden />
      <p className="mt-3 font-semibold text-black/80">{title}</p>
      {body && <p className="mt-1 text-sm text-black/55">{body}</p>}
    </div>
  );
}
