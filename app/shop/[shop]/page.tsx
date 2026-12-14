import { Suspense } from "react";
import { notFound } from "next/navigation";
import HomeBlocks from "@/components/storefront/HomeBlocks";
import { EmptyShelf } from "@/components/storefront/ProductCard";
import { GridSkeleton } from "@/components/storefront/Skeletons";
import { getMarketHome, getShop, PLACEHOLDER } from "@/lib/storefront/data";

type Props = { params: Promise<{ shop: string }> };

/**
 * Static, built at the first visit and kept until the API says the shop changed; the first visit waits for it, so a
 * shop that is not there answers a real 404 (docs/storefront.md).
 */
export const ensureStatic = "navigation";

/** The marketplace's shops are built ahead; the rest at their first visit. */
export async function generateStaticParams() {
  const shops = (await getMarketHome()).shops.map((s) => ({ shop: s.slug }));
  return shops.length > 0 ? shops : [{ shop: PLACEHOLDER }];
}

/** A shop's homepage: its blocks, in the vendor's order (D38). */
export default function ShopHome(props: Props) {
  return (
    <Suspense fallback={<GridSkeleton />}>
      <Home {...props} />
    </Suspense>
  );
}

async function Home({ params }: Props) {
  const shop = await getShop((await params).shop);
  if (!shop) notFound();
  if (shop.home.length === 0) {
    return (
      <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
        <EmptyShelf title={`${shop.name} is setting up`} body="Their products will be here soon." />
      </div>
    );
  }
  return <HomeBlocks shop={shop} />;
}
