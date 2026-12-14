"use client";

import { createContext, useContext } from "react";
import { setTheme, useThemeChoice, type Theme } from "@/lib/themeStore";

export type { Theme };

type ThemeContextType = {
  theme: Theme;
  setTheme: (theme: Theme) => void;
};

// Named ThemeCtx so it does not clash with the exported provider component below.
const ThemeCtx = createContext<ThemeContextType | undefined>(undefined);

/**
 * Light or dark for the dashboards and sign-in pages. The choice is the site's (lib/themeStore.ts): the storefront
 * follows it too (D43), so leaving for a shop keeps it.
 */
export function ThemeContext({ children }: { children: React.ReactNode }) {
  const theme = useThemeChoice();
  return <ThemeCtx.Provider value={{ theme, setTheme }}>{children}</ThemeCtx.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeCtx);
  if (!context) {
    throw new Error("useTheme must be used within a ThemeContext");
  }
  return context;
}
