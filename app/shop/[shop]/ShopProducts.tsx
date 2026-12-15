import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { sectionPath } from "@/lib/storefront/links";
import { EmptyShelf, ProductGrid } from "@/components/storefront/ProductCard";
import { Pager, SortSelect } from "@/components/storefront/ListControls";
import { getShopProducts } from "@/lib/storefront/data";
import { listQuery, type SearchParams } from "@/lib/storefront/query";

/**
 * A page of a shop's products: all of them, one section's, or a search within the shop. Shared by the section and
 * search pages under app/shop/[shop].
 */
export default async function ShopProducts({ shop, section, searchParams, withSearch = false }: { shop: string; section?: string; searchParams: SearchParams; withSearch?: boolean }) {
  const query = listQuery(searchParams);
  const page = await getShopProducts(shop, { ...query, section });
  if (!page) notFound();
  const term = query.q ?? "";

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      {page.section ? (
        <header className="mb-6 space-y-4">
          {page.section.trail.length > 0 && (
            <nav aria-label="Where this section is" className="text-sm text-black/60">
              <ol className="flex flex-wrap items-center gap-1">
                {page.section.trail.map((t) => (
                  <li key={t.slug} className="flex items-center gap-1">
                    <Link href={sectionPath(shop, t.slug)} className="hover:text-(--shop-primary) hover:underline">{t.name}</Link>
                    <span className="pi pi-angle-right text-xs" aria-hidden />
                  </li>
                ))}
                <li aria-current="page" className="font-medium text-black/80">{page.section.name}</li>
              </ol>
            </nav>
          )}
          <div className="flex items-center gap-4">
            {page.section.photo_url && (
              <span className="relative h-16 w-16 shrink-0 overflow-hidden rounded-(--shop-radius)">
                <Image src={page.section.photo_url} alt="" fill sizes="64px" className="object-cover" />
              </span>
            )}
            <h1 className="shop-heading text-2xl font-bold sm:text-3xl">{page.section.name}</h1>
          </div>
          {/* The sections inside it, as Oraimo's "All · Wireless speaker · Earbuds" row (D53). */}
          {page.section.children.length > 0 && (
            <nav aria-label={`Inside ${page.section.name}`} className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
              <ul className="flex gap-2">
                <li>
                  <span aria-current="page" className="inline-flex min-h-10 items-center whitespace-nowrap rounded-full bg-(--shop-primary) px-4 text-sm font-semibold text-(--shop-on-primary)">All</span>
                </li>
                {page.section.children.map((c) => (
                  <li key={c.slug}>
                    <Link href={sectionPath(shop, c.slug)} className="inline-flex min-h-10 items-center whitespace-nowrap rounded-full border border-black/15 px-4 text-sm font-medium text-black/75 hover:border-(--shop-primary) hover:text-(--shop-primary)">{c.name}</Link>
                  </li>
                ))}
              </ul>
            </nav>
          )}
        </header>
      ) : withSearch ? (
        <form role="search" className="mb-6 flex max-w-xl gap-2">
          <label className="sr-only" htmlFor="shop-q">Search this shop</label>
          <input id="shop-q" name="q" type="search" defaultValue={term} minLength={2} placeholder="Search this shop" className="min-h-12 min-w-0 flex-1 rounded-(--shop-radius-control) border border-black/15 px-4 text-base outline-none focus:border-(--shop-primary) focus:ring-2 focus:ring-(--shop-primary)/25" />
          <button type="submit" className="inline-flex min-h-12 items-center gap-2 rounded-(--shop-radius-control) bg-(--shop-primary) px-5 text-sm font-semibold text-(--shop-on-primary) hover:bg-(--shop-primary-dark)">
            <span className="pi pi-search" aria-hidden /> Search
          </button>
        </form>
      ) : null}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-black/60">
          {page.meta.total} {page.meta.total === 1 ? "product" : "products"}
          {term ? <> for &ldquo;{term}&rdquo;</> : null}
        </p>
        {page.meta.total > 1 && <SortSelect />}
      </div>
      {page.data.length > 0 ? <ProductGrid products={page.data} /> : <EmptyShelf title={term ? "Nothing matches" : "Nothing here yet"} body={term ? "Try a shorter word." : "Check back soon."} />}
      <Pager current={page.meta.current_page} last={page.meta.last_page} />
    </div>
  );
}
