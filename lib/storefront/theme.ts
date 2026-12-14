import type { CSSProperties } from "react";
import type { CornerStyle, ShopLook } from "@/services/types/storefront";

/**
 * A shop's look as CSS custom properties, set once on the shop's frame (components/storefront/ShopFrame.tsx), so
 * every storefront component draws in the shop's colours, corners and fonts without knowing which shop it is in.
 * Colour maths matches App\Support\Contrast (WCAG 2.1).
 */

function luminance(hex: string): number {
  const h = hex.replace("#", "");
  const channel = (i: number) => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(0) + 0.7152 * channel(2) + 0.0722 * channel(4);
}

/** WCAG contrast ratio of two #RRGGBB colours, 1 to 21. */
export function contrastRatio(a: string, b: string): number {
  const [la, lb] = [luminance(a), luminance(b)];
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

export function isHexColour(value: string): boolean {
  return /^#[0-9a-f]{6}$/i.test(value);
}

/** Black or white, whichever reads better on `background` (text on the accent, which is never checked). */
export function readableOn(background: string): "#111111" | "#FFFFFF" {
  return contrastRatio(background, "#111111") >= contrastRatio(background, "#FFFFFF") ? "#111111" : "#FFFFFF";
}

const RADIUS: Record<CornerStyle, { card: string; control: string }> = {
  Rounded: { card: "1rem", control: "0.75rem" },
  Soft: { card: "0.5rem", control: "0.375rem" },
  Square: { card: "0", control: "0" },
};

/** The storefront's page in dark mode (app/globals.css, ".dark .shop-scope"): what a shop's colour must read on. */
export const DARK_SURFACE = "#121614";

/** `a` moved towards `b` by `t` (0 to 1), as #RRGGBB. */
function mix(a: string, b: string, t: number): string {
  const channel = (hex: string, i: number) => parseInt(hex.replace("#", "").slice(i, i + 2), 16);
  const out = [0, 2, 4].map((i) => Math.round(channel(a, i) + (channel(b, i) - channel(a, i)) * t));
  return `#${out.map((c) => c.toString(16).padStart(2, "0")).join("")}`.toUpperCase();
}

/**
 * The shop's colour for dark mode: lifted towards white, a tenth at a time, until it reads on the dark page (4.5:1,
 * as the light colour must on white). A royal green #0E5E45 becomes a mint that links and buttons can wear.
 */
export function primaryForDark(primary: string): string {
  for (let t = 0; t <= 1; t += 0.1) {
    const lifted = mix(primary, "#FFFFFF", t);
    if (contrastRatio(lifted, DARK_SURFACE) >= 4.5) return lifted;
  }
  return "#FFFFFF";
}

/**
 * The shop's look as custom properties. Its colour comes in two: light (`--shop-primary-light`) and lifted for dark
 * (`--shop-primary-dark-mode`); `--shop-primary` reads `--sf-primary`, which the stylesheet sets to the dark one under
 * `.dark .shop-scope`, and falls back to the light one anywhere else (the dashboard's look preview). Inline values
 * outrank the stylesheet, hence the indirection.
 */
export function shopThemeStyle(look: ShopLook): CSSProperties {
  const radius = RADIUS[look.corner_style] ?? RADIUS.Rounded;
  const dark = primaryForDark(look.primary);
  return {
    "--shop-primary-light": look.primary,
    "--shop-primary-dark-mode": dark,
    "--shop-on-primary-dark-mode": readableOn(dark),
    "--shop-primary": `var(--sf-primary, ${look.primary})`,
    "--shop-on-primary": "var(--sf-on-primary, #FFFFFF)",
    // A tint of the shop's colour on the page, whichever page it is (white in light mode, near black in dark).
    "--shop-primary-soft": "color-mix(in srgb, var(--shop-primary) 12%, var(--color-white))",
    "--shop-primary-dark": "color-mix(in srgb, var(--shop-primary) 82%, black)",
    // Always deep, in both modes: the footer and other bands with white text on them.
    "--shop-deep": `color-mix(in srgb, ${look.primary} 82%, black)`,
    "--shop-accent": look.accent,
    "--shop-on-accent": readableOn(look.accent),
    "--shop-radius": radius.card,
    "--shop-radius-control": radius.control,
  } as CSSProperties;
}
