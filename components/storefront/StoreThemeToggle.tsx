"use client";

import { setTheme, useThemeChoice } from "@/lib/themeStore";

/**
 * Light or dark on the storefront (D43), in a shop's header and the marketplace's. The same choice as the dashboard's
 * toggle. Both icons are drawn and CSS shows one, so the server's light render never mismatches a dark browser.
 */
export default function StoreThemeToggle({ className = "" }: { className?: string }) {
  const theme = useThemeChoice();
  const next = theme === "dark" ? "light" : "dark";

  return (
    <button
      type="button"
      onClick={() => setTheme(next)}
      aria-label={theme === "dark" ? "Use light mode" : "Use dark mode"}
      title={theme === "dark" ? "Light mode" : "Dark mode"}
      className={`inline-flex h-11 w-11 items-center justify-center rounded-(--shop-radius-control) text-black/70 hover:bg-black/5 ${className}`}
    >
      {/* The icon font sets its own display, so the show/hide sits on a wrapper. */}
      <span className="hidden dark:inline" aria-hidden><span className="pi pi-sun text-lg" /></span>
      <span className="inline dark:hidden" aria-hidden><span className="pi pi-moon text-lg" /></span>
    </button>
  );
}
