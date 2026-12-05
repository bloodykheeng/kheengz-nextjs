import { Suspense } from "react";
import { notFound } from "next/navigation";
import HomeBlocks from "@/components/storefront/HomeBlocks";
import { EmptyShelf } from "@/components/storefront/ProductCard";
import { GridSkeleton } from "@/components/storefront/Skeletons";
import { getShop } from "@/lib/storefront/data";

type Props = { params: Promise<{ shop: string }> };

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
