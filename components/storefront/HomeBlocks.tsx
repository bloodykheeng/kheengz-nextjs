import Link from "next/link";
import Image from "next/image";
import Countdown from "./Countdown";
import { ProductRow } from "./ProductCard";
import { sectionPath, shopPath, whatsAppUrl } from "@/lib/storefront/links";
import type { HomeBlock, StoreShop } from "@/services/types/storefront";

/**
 * A shop's homepage: its blocks in the vendor's order, each kind drawn its own way (HomeSectionKind, D38). The API
 * leaves out a block with nothing to show. docs/storefront.md.
 */
export default function HomeBlocks({ shop }: { shop: StoreShop }) {
  return (
    <>
      {shop.home.map((block, i) => (
        <Block key={block.id} shop={shop} block={block} first={i === 0} />
      ))}
    </>
  );
}

const wrap = "mx-auto w-full max-w-6xl px-4 sm:px-6";
const heading = "shop-heading text-xl font-bold sm:text-2xl";

function Block({ shop, block, first }: { shop: StoreShop; block: HomeBlock; first: boolean }) {
  switch (block.kind) {
    case "Hero": {
      const image = block.image_url ?? shop.look.banner_url;
      return (
        // The shop's band: its own colour and white text in both modes (ink-fixed, app/globals.css).
        <section className={`ink-fixed relative overflow-hidden bg-(--shop-primary-light) text-white ${first ? "" : "mt-10"}`}>
          {image && <Image src={image} alt="" fill priority sizes="100vw" className="object-cover" />}
          {image && <span className="absolute inset-0 bg-linear-to-t from-black/70 via-black/35 to-black/10" aria-hidden />}
          <div className={`${wrap} relative flex min-h-64 flex-col justify-end py-10 sm:min-h-80 sm:py-14`}>
            <h1 className="shop-heading max-w-2xl text-3xl font-extrabold leading-tight sm:text-5xl">{block.title ?? shop.name}</h1>
            {(block.body ?? shop.look.tagline) && <p className="mt-3 max-w-xl text-base text-white/90 sm:text-lg">{block.body ?? shop.look.tagline}</p>}
            <div className="mt-6">
              <Link href={shopPath(shop.slug, "/search")} className="inline-flex min-h-12 items-center gap-2 rounded-(--shop-radius-control) bg-(--shop-accent) px-5 text-sm font-bold text-(--shop-on-accent) hover:opacity-90">
                Shop now <span className="pi pi-arrow-right text-xs" aria-hidden />
              </Link>
            </div>
          </div>
        </section>
      );
    }

    case "Shop sections":
      // The top sections as tiles; each one's page shows the sections inside it (D53).
      if (!shop.sections.some((s) => !s.parent_slug)) return null;
      return (
        <section className={`${wrap} mt-10`}>
          <h2 className={heading}>{block.title ?? "Shop by section"}</h2>
          <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {shop.sections.filter((s) => !s.parent_slug).map((s) => (
              <li key={s.slug}>
                <Link href={sectionPath(shop.slug, s.slug)} className={`group relative flex aspect-4/3 items-end overflow-hidden rounded-(--shop-radius) bg-(--shop-primary-soft) p-3 ${s.photo_url ? "ink-fixed" : ""}`}>
                  {s.photo_url && <Image src={s.photo_url} alt="" fill sizes="(min-width: 640px) 25vw, 50vw" className="object-cover transition-transform duration-300 group-hover:scale-[1.04]" />}
                  {s.photo_url && <span className="absolute inset-0 bg-linear-to-t from-black/65 to-transparent" aria-hidden />}
                  <span className={`relative ${s.photo_url ? "text-white" : "text-(--shop-primary)"}`}>
                    <span className="block font-semibold leading-tight">{s.name}</span>
                    <span className="block text-xs opacity-80">{s.products_count} {s.products_count === 1 ? "product" : "products"}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      );

    case "Products":
      return (
        <section className={`${wrap} mt-10`}>
          <div className="mb-4 flex items-end justify-between gap-3">
            <h2 className={heading}>{block.title ?? "New in"}</h2>
            <Link href={block.section ? sectionPath(shop.slug, block.section.slug) : shopPath(shop.slug, "/search")} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-(--shop-primary) hover:underline">
              See all <span className="pi pi-arrow-right text-xs" aria-hidden />
            </Link>
          </div>
          <ProductRow products={block.products} />
        </section>
      );

    case "Promo banner": {
      const href = block.section ? sectionPath(shop.slug, block.section.slug) : shopPath(shop.slug, "/search");
      return (
        <section className={`${wrap} mt-10`}>
          <Link href={href} className="ink-fixed group relative flex min-h-44 flex-col justify-center overflow-hidden rounded-(--shop-radius) bg-(--shop-accent) px-6 py-8 text-(--shop-on-accent) sm:px-10">
            {block.image_url && <Image src={block.image_url} alt="" fill sizes="(min-width: 1152px) 1152px, 100vw" className="object-cover" />}
            {block.image_url && <span className="absolute inset-0 bg-black/45" aria-hidden />}
            <span className={`relative ${block.image_url ? "text-white" : ""}`}>
              <span className="shop-heading block text-2xl font-extrabold sm:text-3xl">{block.title}</span>
              {block.body && <span className="mt-2 block max-w-xl">{block.body}</span>}
              <span className="mt-4 flex flex-wrap items-center gap-3">
                <span className="inline-flex min-h-11 items-center gap-1 font-bold underline-offset-4 group-hover:underline">
                  Shop the offer <span className="pi pi-arrow-right text-xs" aria-hidden />
                </span>
                {block.ends_at && <Countdown endsAt={block.ends_at} />}
              </span>
            </span>
          </Link>
        </section>
      );
    }

    case "Our story":
      return (
        <section className={`${wrap} mt-12`}>
          <div className={`grid items-center gap-6 ${block.image_url ? "sm:grid-cols-2" : ""}`}>
            {block.image_url && (
              <span className="relative block aspect-4/3 overflow-hidden rounded-(--shop-radius)">
                <Image src={block.image_url} alt="" fill sizes="(min-width: 640px) 50vw, 100vw" className="object-cover" />
              </span>
            )}
            <div>
              <h2 className={heading}>{block.title ?? "Our story"}</h2>
              <p className="mt-3 whitespace-pre-line leading-relaxed text-black/75">{block.body}</p>
            </div>
          </div>
        </section>
      );

    case "Visit us":
      if (shop.locations.length === 0) return null;
      return (
        <section className={`${wrap} mt-12`}>
          <h2 className={heading}>{block.title ?? "Visit us"}</h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {shop.locations.map((l) => (
              <li key={`${l.name}-${l.address}`} className="rounded-(--shop-radius) border border-black/10 p-4">
                <p className="font-semibold">{l.name}</p>
                <p className="mt-1 text-sm text-black/70">{l.address}, {l.area}</p>
                {l.opening_hours && <p className="mt-1 text-sm text-black/55"><span className="pi pi-clock mr-1 text-xs" aria-hidden />{l.opening_hours}</p>}
                <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${l.address}, ${l.area}, Uganda`)}`} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-(--shop-primary) hover:underline">
                  <span className="pi pi-map-marker" aria-hidden /> Directions
                </a>
              </li>
            ))}
          </ul>
        </section>
      );

    case "WhatsApp":
      return (
        <a
          href={whatsAppUrl(shop.phone, `Hello ${shop.name}, I found you on your shop page.`)}
          target="_blank"
          rel="noopener noreferrer"
          className="ink-fixed fixed bottom-5 right-5 z-40 inline-flex h-14 items-center gap-2 rounded-full bg-[#1F8F4E] px-5 font-semibold text-white shadow-lg shadow-black/20 hover:bg-[#187A42]"
        >
          <span className="pi pi-whatsapp text-xl" aria-hidden />
          <span>{block.title ?? "Chat with us"}</span>
        </a>
      );

    case "Questions":
      return (
        <section className={`${wrap} mt-12`}>
          <h2 className={heading}>{block.title ?? "Questions"}</h2>
          <div className="mt-4 divide-y divide-black/10 rounded-(--shop-radius) border border-black/10">
            {block.items.map((item) => (
              <details key={item.question} className="group px-4">
                <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 py-3 font-medium">
                  {item.question}
                  <span className="pi pi-chevron-down text-xs text-black/50 transition-transform group-open:rotate-180" aria-hidden />
                </summary>
                <p className="whitespace-pre-line pb-4 text-sm leading-relaxed text-black/70">{item.answer}</p>
              </details>
            ))}
          </div>
        </section>
      );
  }
}
