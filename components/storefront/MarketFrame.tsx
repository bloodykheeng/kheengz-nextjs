import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import Logo from "@/components/brand/Logo";
import CartButton from "./CartButton";
import StoreThemeToggle from "./StoreThemeToggle";
import VisitSource from "./VisitSource";
import { APP_NAME } from "@/lib/brand";
import { shopThemeStyle } from "@/lib/storefront/theme";

/** The marketplace draws its cards with the platform's own look (workspace D8): royal green and gold, rounded. */
const PLATFORM_LOOK = shopThemeStyle({ primary: "#0E5E45", accent: "#D9A21B", font_pair: "Modern", corner_style: "Rounded", logo_url: null, banner_url: null, tagline: null, custom: false });
const PLATFORM_FONTS = { "--shop-heading": "var(--font-display), ui-sans-serif, system-ui, sans-serif", "--shop-body": "var(--font-geist-sans), ui-sans-serif, system-ui, sans-serif" } as CSSProperties;

/** The marketplace's frame: its header with search, and its footer. Static, so it is part of every page's shell. */
export default function MarketFrame({ children }: { children: ReactNode }) {
  return (
    <div className="shop-scope flex min-h-dvh flex-col bg-(--cream) text-(--ink)" style={{ ...PLATFORM_LOOK, ...PLATFORM_FONTS }}>
      <header className="sticky top-0 z-30 border-b border-(--ink)/10 bg-(--cream)/95 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-3 px-4 sm:px-6">
          <Logo className="shrink-0" />
          <form action="/search" role="search" className="ml-auto hidden w-full max-w-md md:block">
            <label className="sr-only" htmlFor="market-search">Search products and shops</label>
            <input id="market-search" name="q" type="search" minLength={2} placeholder="Search basins, phones, shops..." className="min-h-11 w-full rounded-xl border border-(--ink)/15 bg-white px-4 text-sm outline-none focus:border-(--brand) focus:ring-2 focus:ring-(--brand-ring)" />
          </form>
          <nav className="ml-auto flex items-center gap-1 md:ml-2">
            <Link href="/search" className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-(--ink)/70 hover:bg-(--brand-light) md:hidden" aria-label="Search">
              <span className="pi pi-search" aria-hidden />
            </Link>
            <Link href="/sell" className="hidden min-h-11 items-center rounded-xl px-3 text-sm font-semibold text-(--brand-ink) hover:bg-(--brand-light) sm:inline-flex">Sell on {APP_NAME}</Link>
            <Link href="/login" className="inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold text-(--brand-ink) hover:bg-(--brand-light)">Sign in</Link>
            <StoreThemeToggle />
            <CartButton />
          </nav>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <VisitSource />
      <footer className="mt-16 border-t border-(--ink)/10">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap justify-between gap-3 px-4 py-6 text-xs text-(--ink)/55 sm:px-6">
          <span>{APP_NAME}: shops near you, pay on delivery.</span>
          <span className="flex gap-4">
            <Link href="/orders" className="font-semibold hover:underline">My orders</Link>
            <Link href="/track" className="font-semibold hover:underline">Track an order</Link>
            <Link href="/sell" className="font-semibold hover:underline">Sell on {APP_NAME}</Link>
          </span>
        </div>
      </footer>
    </div>
  );
}
