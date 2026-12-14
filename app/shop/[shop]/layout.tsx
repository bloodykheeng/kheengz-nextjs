import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import ShopFrame from "@/components/storefront/ShopFrame";
import { ShopSkeleton } from "@/components/storefront/Skeletons";
import { getShop } from "@/lib/storefront/data";
import { shopUrl } from "@/lib/storefront/links";

type Props = { params: Promise<{ shop: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const shop = await getShop((await params).shop);
  if (!shop) return { title: "Shop not found" };
  const description = shop.look.tagline ?? shop.description ?? `${shop.name} on Kheengz: order online, pay with Mobile Money or cash on delivery.`;
  return {
    title: { template: `%s | ${shop.name}`, default: shop.name },
    description,
    alternates: { canonical: shopUrl(shop.slug) },
    openGraph: { title: shop.name, description, url: shopUrl(shop.slug), images: shop.look.banner_url ? [shop.look.banner_url] : shop.look.logo_url ? [shop.look.logo_url] : undefined },
    other: { "theme-color": shop.look.primary },
  };
}

/**
 * A shop on the storefront, at `/shop/<shop>` here and at `<shop>.SHOPS_DOMAIN` through proxy.ts. Its look wraps every
 * page under it. The address is read inside the boundary, so the shell is shared by every shop and served at once
 * (docs/storefront.md).
 */
export default function ShopLayout({ params, children }: Props & { children: ReactNode }) {
  return (
    <Suspense fallback={<ShopSkeleton />}>
      <Frame params={params}>{children}</Frame>
    </Suspense>
  );
}

async function Frame({ params, children }: Props & { children: ReactNode }) {
  const shop = await getShop((await params).shop);
  if (!shop) notFound();
  return <ShopFrame shop={shop}>{children}</ShopFrame>;
}
