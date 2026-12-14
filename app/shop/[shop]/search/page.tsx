import type { Metadata } from "next";
import { Suspense } from "react";
import { GridSkeleton } from "@/components/storefront/Skeletons";
import type { SearchParams } from "@/lib/storefront/query";
import ShopProducts from "../ShopProducts";

export const metadata: Metadata = { title: "All products" };

type Props = { params: Promise<{ shop: string }>; searchParams: Promise<SearchParams> };

/** Every product of the shop, or those matching a search within it. */
export default function ShopSearchPage(props: Props) {
  return (
    <Suspense fallback={<GridSkeleton />}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ params, searchParams }: Props) {
  const [{ shop }, query] = [await params, await searchParams];
  return <ShopProducts shop={shop} searchParams={query} withSearch />;
}
