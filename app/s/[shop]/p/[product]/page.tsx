import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import ProductView from "@/components/storefront/ProductView";
import { ProductSkeleton } from "@/components/storefront/Skeletons";
import { getProduct } from "@/lib/storefront/data";
import { shopUrl } from "@/lib/storefront/links";
import type { StoreProduct } from "@/services/types/storefront";

type Props = { params: Promise<{ shop: string; product: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { shop, product: slug } = await params;
  const product = await getProduct(shop, slug);
  if (!product) return { title: "Product not found" };
  const url = shopUrl(shop, `/p/${slug}`);
  const description = product.description?.slice(0, 160) ?? `${product.name} from ${product.shop.name}. Pay with Mobile Money or cash on delivery.`;
  return {
    title: product.name,
    description,
    alternates: { canonical: url },
    openGraph: { type: "website", title: product.name, description, url, images: product.photos[0] ? [{ url: product.photos[0].url, width: product.photos[0].width, height: product.photos[0].height }] : undefined },
  };
}

/** A product page (D19, D38): photos, variants, price breaks, stock state, ordering and sharing. */
export default function ProductPage(props: Props) {
  return (
    <Suspense fallback={<ProductSkeleton />}>
      <Content {...props} />
    </Suspense>
  );
}

/** schema.org Product, so search results can show the price and whether it is in stock. */
function structuredData(product: StoreProduct, url: string) {
  const prices = product.variants.map((v) => v.price);
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description ?? undefined,
    image: product.photos.map((p) => p.url),
    category: product.category.path,
    brand: { "@type": "Brand", name: product.shop.name },
    offers: {
      "@type": "AggregateOffer",
      priceCurrency: "UGX",
      lowPrice: Math.min(...prices),
      highPrice: Math.max(...prices),
      offerCount: product.variants.length,
      availability: product.variants.some((v) => v.stock.state !== "Sold out") ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      url,
    },
  };
}

async function Content({ params }: Props) {
  const { shop, product: slug } = await params;
  const product = await getProduct(shop, slug);
  if (!product) notFound();
  const url = shopUrl(shop, `/p/${slug}`);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      {product.variants.length > 0 && (
        <script
          type="application/ld+json"
          // JSON-LD per Next's guide (guides/json-ld): `<` escaped so a name can never close the tag.
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData(product, url)).replace(/</g, "\\u003c") }}
        />
      )}
      <ProductView product={product} url={url} />
    </div>
  );
}
