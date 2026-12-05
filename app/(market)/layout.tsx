import type { ReactNode } from "react";
import MarketFrame from "@/components/storefront/MarketFrame";

/** The marketplace's pages: home, categories, search (docs/storefront.md). */
export default function MarketLayout({ children }: { children: ReactNode }) {
  return <MarketFrame>{children}</MarketFrame>;
}
