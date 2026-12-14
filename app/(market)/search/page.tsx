import type { Metadata } from "next";
import { Suspense } from "react";
import { searchProducts } from "@/lib/storefront/data";
import { listQuery, type SearchParams } from "@/lib/storefront/query";
import { EmptyShelf, ProductGrid } from "@/components/storefront/ProductCard";
import { Pager, SortSelect } from "@/components/storefront/ListControls";
import { GridSkeleton } from "@/components/storefront/Skeletons";

export const metadata: Metadata = { title: "Search", robots: { index: false } };

type Props = { searchParams: Promise<SearchParams> };

/** Search the marketplace: product, shop and category names, on sale only. */
export default function SearchPage(props: Props) {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <Suspense fallback={<GridSkeleton title={false} />}>
        <Results {...props} />
      </Suspense>
    </div>
  );
}

async function Results({ searchParams }: Props) {
  const query = listQuery(await searchParams);
  const results = await searchProducts(query);
  const term = query.q ?? "";

  return (
    <>
      <form action="/search" role="search" className="flex max-w-xl gap-2">
        <label className="sr-only" htmlFor="search-q">Search products and shops</label>
        <input id="search-q" name="q" type="search" defaultValue={term} required minLength={2} autoFocus={!term} placeholder="What do you need today?" className="min-h-12 min-w-0 flex-1 rounded-xl border border-(--ink)/15 bg-white px-4 text-base outline-none focus:border-(--brand) focus:ring-2 focus:ring-(--brand-ring)" />
        <button type="submit" className="ink-fixed inline-flex min-h-12 items-center gap-2 rounded-xl bg-(--brand) px-5 text-sm font-semibold text-white hover:bg-(--brand-dark)">
          <span className="pi pi-search" aria-hidden /> Search
        </button>
      </form>
      {term.length >= 2 && (
        <>
          <div className="mb-4 mt-6 flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-lg font-semibold">
              {results.meta.total} {results.meta.total === 1 ? "result" : "results"} for &ldquo;{term}&rdquo;
            </h1>
            {results.meta.total > 0 && <SortSelect />}
          </div>
          {results.data.length > 0 ? <ProductGrid products={results.data} showShop /> : <EmptyShelf title="Nothing matches yet" body="Check the spelling, or try a shorter word like basin or phone." />}
          <Pager current={results.meta.current_page} last={results.meta.last_page} />
        </>
      )}
    </>
  );
}
