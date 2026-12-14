import type { Metadata } from "next";
import { Suspense } from "react";
import { GridSkeleton } from "@/components/storefront/Skeletons";
import { getShopProducts } from "@/lib/storefront/data";
import { shopUrl } from "@/lib/storefront/links";
import type { SearchParams } from "@/lib/storefront/query";
import ShopProducts from "../../ShopProducts";

type Props = { params: Promise<{ shop: string; section: string }>; searchParams: Promise<SearchParams> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { shop, section } = await params;
  const page = await getShopProducts(shop, { section });
  if (!page?.section) return { title: "Section not found" };
  return { title: page.section.name, alternates: { canonical: shopUrl(shop, `/c/${section}`) } };
}

/** One of the shop's own sections (D32). */
export default function SectionPage(props: Props) {
  return (
    <Suspense fallback={<GridSkeleton />}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ params, searchParams }: Props) {
  const [{ shop, section }, query] = [await params, await searchParams];
  return <ShopProducts shop={shop} section={section} searchParams={query} />;
}
