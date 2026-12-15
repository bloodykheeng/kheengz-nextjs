import type { ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import CartButton from "./CartButton";
import StoreThemeToggle from "./StoreThemeToggle";
import VisitSource from "./VisitSource";
import { APP_NAME } from "@/lib/brand";
import { ugandanLocal } from "@/lib/phone";
import { initials } from "@/lib/format";
import { fontPair } from "@/lib/storefront/fonts";
import { sectionPath, shopPath, whatsAppUrl } from "@/lib/storefront/links";
import { ShopScopeProvider } from "@/lib/storefront/scope";
import { shopThemeStyle } from "@/lib/storefront/theme";
import type { StoreShop } from "@/services/types/storefront";

/**
 * A shop's frame on the storefront: its colours, corners and fonts as CSS variables (lib/storefront/theme.ts), its
 * header with search and sections, and its footer. Shared by the public pages and the vendor's preview, so the
 * preview is the page. Our own Tailwind only, no PrimeReact (workspace CLAUDE.md).
 */
export default function ShopFrame({ shop, children }: { shop: StoreShop; children: ReactNode }) {
  const fonts = fontPair(shop.look.font_pair);
  const home = shopPath(shop.slug);
  const where = shop.locations.find((l) => l.is_default) ?? shop.locations[0];

  return (
    // Buying stays in the shop: its cart button, cart, checkout, orders and tracking (lib/storefront/scope.tsx).
    <ShopScopeProvider shop={{ slug: shop.slug, name: shop.name }}>
    <div className={`shop-scope flex min-h-dvh flex-col bg-white text-black/90 ${fonts.className}`} style={{ ...shopThemeStyle(shop.look), ...fonts.style }}>
      <header className="sticky top-0 z-30 border-b border-black/10 bg-white/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl items-center gap-3 px-4 py-2.5 sm:px-6">
          <Link href={home} className="flex min-w-0 items-center gap-2.5">
            {shop.look.logo_url ? (
              <Image src={shop.look.logo_url} alt="" width={40} height={40} className="h-10 w-10 shrink-0 rounded-(--shop-radius-control) object-contain" />
            ) : (
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-(--shop-radius-control) bg-(--shop-primary) text-sm font-bold text-(--shop-on-primary)" aria-hidden>
                {initials(shop.name)}
              </span>
            )}
            <span className="min-w-0">
              <span className="shop-heading block truncate text-lg font-bold leading-tight">{shop.name}</span>
              {shop.look.tagline && <span className="block truncate text-xs text-black/55">{shop.look.tagline}</span>}
            </span>
          </Link>
          <form action={shopPath(shop.slug, "/search")} className="ml-auto hidden w-full max-w-xs sm:block" role="search">
            <label className="sr-only" htmlFor="shop-search">Search {shop.name}</label>
            <input id="shop-search" name="q" type="search" minLength={2} placeholder={`Search ${shop.name}`} className="min-h-11 w-full rounded-(--shop-radius-control) border border-black/15 bg-white px-3 text-sm outline-none focus:border-(--shop-primary) focus:ring-2 focus:ring-(--shop-primary)/25" />
          </form>
          <Link href={shopPath(shop.slug, "/search")} className="ml-auto inline-flex h-11 w-11 items-center justify-center rounded-(--shop-radius-control) text-black/70 hover:bg-black/5 sm:hidden" aria-label={`Search ${shop.name}`}>
            <span className="pi pi-search" aria-hidden />
          </Link>
          <StoreThemeToggle className="shrink-0" />
          <CartButton className="shrink-0" />
        </div>
        {shop.sections.length > 0 && (
          <nav aria-label="Sections" className="mx-auto w-full max-w-6xl overflow-x-auto px-4 sm:px-6">
            <ul className="flex gap-1 pb-2">
              <li><Link href={shopPath(shop.slug, "/search")} className="inline-flex min-h-9 items-center whitespace-nowrap rounded-full px-3 text-sm font-medium text-black/70 hover:bg-(--shop-primary-soft)">All products</Link></li>
              {/* The top sections; a section's page shows the ones inside it (D53). */}
              {shop.sections.filter((s) => !s.parent_slug).map((s) => (
                <li key={s.slug}>
                  <Link href={sectionPath(shop.slug, s.slug)} className="inline-flex min-h-9 items-center whitespace-nowrap rounded-full px-3 text-sm font-medium text-black/70 hover:bg-(--shop-primary-soft)">{s.name}</Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </header>

      <main className="flex-1">{children}</main>
      <VisitSource />

      <footer className="ink-fixed mt-16 bg-(--shop-deep) text-white/85">
        <div className="mx-auto grid w-full max-w-6xl gap-6 px-4 py-10 sm:grid-cols-3 sm:px-6">
          <div>
            <p className="shop-heading text-lg font-bold text-white">{shop.name}</p>
            {shop.description && <p className="mt-2 line-clamp-4 text-sm text-white/70">{shop.description}</p>}
            {/* The year alone: a buyer weighs "since 2019", not the day (D42). Sliced from the day, so no zone moves it. */}
            {shop.in_business_since && <p className="mt-2 text-sm text-white/70">In business since {shop.in_business_since.slice(0, 4)}</p>}
          </div>
          {where && (
            <div className="text-sm">
              <p className="font-semibold text-white">Find us</p>
              <p className="mt-2">{where.address}, {where.area}</p>
              {where.opening_hours && <p className="mt-1 text-white/70">{where.opening_hours}</p>}
            </div>
          )}
          <div className="text-sm">
            <p className="font-semibold text-white">Talk to us</p>
            <a href={`tel:+${shop.phone}`} className="mt-2 inline-flex min-h-11 items-center gap-2 hover:underline">
              <span className="pi pi-phone" aria-hidden /> {ugandanLocal(shop.phone) || `+${shop.phone}`}
            </a>
            <br />
            <a href={whatsAppUrl(shop.phone)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 hover:underline">
              <span className="pi pi-whatsapp" aria-hidden /> WhatsApp
            </a>
          </div>
        </div>
        <nav aria-label={`${shop.name} orders`} className="mx-auto flex w-full max-w-6xl flex-wrap gap-x-6 px-4 pb-4 text-sm sm:px-6">
          <Link href={shopPath(shop.slug, "/orders")} className="inline-flex min-h-11 items-center font-semibold hover:underline">My orders</Link>
          <Link href={shopPath(shop.slug, "/track")} className="inline-flex min-h-11 items-center font-semibold hover:underline">Track an order</Link>
        </nav>
        {/* The one way out of the shop, said as such. */}
        <p className="border-t border-white/10 py-4 text-center text-xs text-white/55">
          Sold on {APP_NAME}. Pay on delivery. <Link href="/" className="font-semibold hover:underline">Visit every shop on {APP_NAME} <span aria-hidden>→</span></Link>
        </p>
      </footer>
    </div>
    </ShopScopeProvider>
  );
}
