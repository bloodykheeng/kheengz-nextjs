import { Bricolage_Grotesque, Nunito, Playfair_Display, Source_Sans_3 } from "next/font/google";
import type { FontPair } from "@/services/types/storefront";

/**
 * The font pairs a shop can pick (FontPair, D38), each a heading face and a body face, self-hosted by next/font.
 * Modern is the platform's own pair, already loaded by app/layout.tsx (Plus Jakarta Sans, Inter), so it costs
 * nothing more. The others are not preloaded: a page uses one pair, and preloading the rest would cost every buyer
 * the bytes; a face downloads only when a page draws text in it.
 */

const playfair = Playfair_Display({ subsets: ["latin"], weight: ["600", "700", "800"], variable: "--shop-font-classic-h", preload: false });
const sourceSans = Source_Sans_3({ subsets: ["latin"], variable: "--shop-font-classic-b", preload: false });
const nunito = Nunito({ subsets: ["latin"], weight: ["400", "600", "700", "800"], variable: "--shop-font-friendly", preload: false });
const bricolage = Bricolage_Grotesque({ subsets: ["latin"], weight: ["600", "700", "800"], variable: "--shop-font-bold-h", preload: false });

const DISPLAY = "var(--font-display)";
const BODY = "var(--font-geist-sans)";

const PAIRS: Record<FontPair, { className: string; heading: string; body: string }> = {
  Modern: { className: "", heading: DISPLAY, body: BODY },
  Classic: { className: `${playfair.variable} ${sourceSans.variable}`, heading: "var(--shop-font-classic-h)", body: "var(--shop-font-classic-b)" },
  Friendly: { className: nunito.variable, heading: "var(--shop-font-friendly)", body: "var(--shop-font-friendly)" },
  Bold: { className: bricolage.variable, heading: "var(--shop-font-bold-h)", body: BODY },
};

/** The class that loads a pair's faces, and the font stacks for `--shop-heading` and `--shop-body`. */
export function fontPair(pair: FontPair) {
  const chosen = PAIRS[pair] ?? PAIRS.Modern;
  return {
    className: chosen.className,
    style: { "--shop-heading": `${chosen.heading}, ui-sans-serif, system-ui, sans-serif`, "--shop-body": `${chosen.body}, ui-sans-serif, system-ui, sans-serif` },
  };
}
