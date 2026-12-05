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

export function shopThemeStyle(look: ShopLook): CSSProperties {
  const radius = RADIUS[look.corner_style] ?? RADIUS.Rounded;
  return {
    "--shop-primary": look.primary,
    "--shop-on-primary": "#FFFFFF",
    "--shop-primary-soft": `color-mix(in srgb, ${look.primary} 9%, white)`,
    "--shop-primary-dark": `color-mix(in srgb, ${look.primary} 82%, black)`,
    "--shop-accent": look.accent,
    "--shop-on-accent": readableOn(look.accent),
    "--shop-radius": radius.card,
    "--shop-radius-control": radius.control,
  } as CSSProperties;
}
