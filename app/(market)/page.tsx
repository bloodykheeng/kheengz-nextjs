import Link from "next/link";
import Image from "next/image";
import { APP_NAME } from "@/lib/brand";
import { initials } from "@/lib/format";
import { getMarketHome } from "@/lib/storefront/data";
import { categoryPath, shopPath } from "@/lib/storefront/links";
import { ProductGrid } from "@/components/storefront/ProductCard";

const PROMISES = [
  { icon: "pi-bolt", title: "Buy in a minute", body: "No account, no password: your phone number is enough." },
  { icon: "pi-wallet", title: "Pay how you like", body: "MTN or Airtel Mobile Money, or cash when your order arrives." },
  { icon: "pi-truck", title: "Delivered by boda", body: "Each shop sends your order with its own rider." },
];

/**
 * The marketplace's front page: what it promises, its categories, what is new and the shops selling. Its data is
 * cached (lib/storefront/data.ts), so the whole page is part of the prerendered shell and rebuilt in the background
 * each minute.
 */
export default async function HomePage() {
  const home = await getMarketHome();
  const categories = home.categories.filter((c) => c.products_count > 0);

  return (
    <>
      <section className="mx-auto w-full max-w-6xl px-4 pb-10 pt-10 sm:px-6 sm:pt-16">
        <p className="text-xs font-semibold uppercase tracking-[0.28em] text-(--accent)">Shops near you, open all day</p>
        <h1 className="shop-heading mt-3 max-w-3xl text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-6xl">
          Order from local shops. <span className="text-(--brand-ink)">Pay on delivery.</span>
        </h1>
        <form action="/search" role="search" className="mt-7 flex max-w-xl gap-2">
          <label className="sr-only" htmlFor="hero-search">Search products and shops</label>
          <input id="hero-search" name="q" type="search" required minLength={2} placeholder="What do you need today?" className="min-h-12 min-w-0 flex-1 rounded-xl border border-(--ink)/15 bg-white px-4 text-base outline-none focus:border-(--brand) focus:ring-2 focus:ring-(--brand-ring)" />
          <button type="submit" className="ink-fixed inline-flex min-h-12 items-center gap-2 rounded-xl bg-(--brand) px-5 text-sm font-semibold text-white hover:bg-(--brand-dark)">
            <span className="pi pi-search" aria-hidden /> Search
          </button>
        </form>
        <ul className="mt-8 grid gap-3 sm:grid-cols-3">
          {PROMISES.map((p) => (
            <li key={p.title} className="flex gap-3 rounded-2xl border border-(--ink)/10 bg-white/70 p-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-(--brand-light) text-(--brand-ink)"><span className={`pi ${p.icon}`} aria-hidden /></span>
              <span>
                <span className="block font-semibold">{p.title}</span>
                <span className="block text-sm text-(--ink)/65">{p.body}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      {categories.length > 0 && (
        <section className="mx-auto w-full max-w-6xl px-4 sm:px-6">
          <h2 className="shop-heading text-xl font-bold sm:text-2xl">Shop by category</h2>
          <ul className="mt-4 flex flex-wrap gap-2">
            {categories.map((c) => (
              <li key={c.slug}>
                <Link href={categoryPath(c.slug)} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-(--ink)/15 bg-white px-4 text-sm font-medium hover:border-(--brand) hover:text-(--brand-ink)">
                  {c.name} <span className="text-xs text-(--ink)/45">{c.products_count}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {home.new_in.length > 0 && (
        <section className="mx-auto mt-10 w-full max-w-6xl px-4 sm:px-6">
          <h2 className="shop-heading mb-4 text-xl font-bold sm:text-2xl">New in</h2>
          <ProductGrid products={home.new_in} showShop />
        </section>
      )}

      {home.shops.length > 0 ? (
        <section className="mx-auto mt-12 w-full max-w-6xl px-4 sm:px-6">
          <h2 className="shop-heading mb-4 text-xl font-bold sm:text-2xl">Shops</h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {home.shops.map((s) => (
              <li key={s.slug}>
                <Link href={shopPath(s.slug)} className="flex items-center gap-3 rounded-2xl border border-(--ink)/10 bg-white p-4 hover:border-(--brand)">
                  {s.look.logo_url ? (
                    <Image src={s.look.logo_url} alt="" width={48} height={48} className="h-12 w-12 rounded-xl object-contain" />
                  ) : (
                    <span className="ink-fixed flex h-12 w-12 items-center justify-center rounded-xl font-bold text-white" style={{ background: s.look.primary }} aria-hidden>{initials(s.name)}</span>
                  )}
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{s.name}</span>
                    <span className="block truncate text-sm text-(--ink)/60">{s.look.tagline ?? s.shop_type}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <section className="mx-auto mt-6 w-full max-w-6xl px-4 sm:px-6">
          <div className="rounded-2xl border border-dashed border-(--ink)/20 p-8 text-center">
            <p className="font-semibold">The first shops open soon.</p>
            <p className="mt-1 text-sm text-(--ink)/60">Have a shop? Sell on {APP_NAME} and reach buyers near you.</p>
            <Link href="/sell" className="ink-fixed mt-4 inline-flex min-h-11 items-center rounded-xl bg-(--brand) px-5 text-sm font-semibold text-white">Sell on {APP_NAME}</Link>
          </div>
        </section>
      )}
    </>
  );
}
