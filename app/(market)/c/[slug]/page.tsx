import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCategoryPage } from "@/lib/storefront/data";
import { categoryPath } from "@/lib/storefront/links";
import { listQuery, readFilters, toggleFilterHref, type SearchParams } from "@/lib/storefront/query";
import { EmptyShelf, ProductGrid } from "@/components/storefront/ProductCard";
import { Pager, SortSelect } from "@/components/storefront/ListControls";
import { GridSkeleton } from "@/components/storefront/Skeletons";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<SearchParams> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const page = await getCategoryPage(slug, {}, {});
  if (!page) return { title: "Category not found" };
  return {
    title: page.category.name,
    description: `${page.category.name} from shops near you, with Mobile Money or cash on delivery.`,
    alternates: { canonical: categoryPath(slug) },
  };
}

/** A category of the marketplace: its products from every shop, narrowed by its filters (D32). */
export default function CategoryPage(props: Props) {
  return (
    <Suspense fallback={<GridSkeleton />}>
      <CategoryContent {...props} />
    </Suspense>
  );
}

async function CategoryContent({ params, searchParams }: Props) {
  const [{ slug }, query] = [await params, await searchParams];
  const page = await getCategoryPage(slug, listQuery(query), readFilters(query));
  if (!page) notFound();
  const { category, facets } = page;
  const path = categoryPath(slug);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <nav aria-label="Breadcrumb" className="text-sm text-(--ink)/55">
        <Link href="/" className="hover:underline">Home</Link>
        {category.parent && <> <span aria-hidden>›</span> <Link href={categoryPath(category.parent.slug)} className="hover:underline">{category.parent.name}</Link></>}
      </nav>
      <h1 className="shop-heading mt-1 text-3xl font-extrabold">{category.name}</h1>

      {category.children.length > 0 && (
        <ul className="mt-4 flex gap-2 overflow-x-auto pb-1">
          {category.children.map((c) => (
            <li key={c.slug}><Link href={categoryPath(c.slug)} className="inline-flex min-h-10 items-center whitespace-nowrap rounded-full border border-(--ink)/15 bg-white px-4 text-sm font-medium hover:border-(--brand)">{c.name}</Link></li>
          ))}
        </ul>
      )}

      <div className="mt-6 grid gap-8 lg:grid-cols-[14rem_1fr]">
        {facets.length > 0 && (
          <aside aria-label="Filters" className="space-y-5">
            {facets.map((facet) => (
              <fieldset key={facet.id}>
                <legend className="text-sm font-semibold">{facet.name}</legend>
                <ul className="mt-2 flex flex-wrap gap-2 lg:flex-col lg:gap-1">
                  {facet.choices.map((choice) => (
                    <li key={choice.id}>
                      <Link href={toggleFilterHref(path, query, facet.id, choice.id)} scroll={false} aria-pressed={choice.chosen}
                        className={`inline-flex min-h-10 items-center gap-2 rounded-full border px-3 text-sm lg:w-full lg:rounded-lg ${choice.chosen ? "border-(--brand) bg-(--brand-light) font-semibold text-(--brand-ink)" : "border-(--ink)/15 bg-white hover:border-(--ink)/40"}`}>
                        <span className={`pi ${choice.chosen ? "pi-check-square" : "pi-stop"} text-xs`} aria-hidden />
                        <span className="flex-1">{choice.value}</span>
                        <span className="text-xs text-(--ink)/45">{choice.count}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </fieldset>
            ))}
            {Object.keys(readFilters(query)).length > 0 && <Link href={path} className="inline-flex min-h-10 items-center text-sm font-semibold text-(--brand-ink) hover:underline">Clear filters</Link>}
          </aside>
        )}

        <div className={facets.length > 0 ? "" : "lg:col-span-2"}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-(--ink)/60">{page.meta.total} {page.meta.total === 1 ? "product" : "products"}</p>
            <SortSelect />
          </div>
          {page.data.length > 0 ? <ProductGrid products={page.data} showShop /> : <EmptyShelf title="Nothing here yet" body="Try fewer filters, or another category." />}
          <Pager current={page.meta.current_page} last={page.meta.last_page} />
        </div>
      </div>
    </div>
  );
}
