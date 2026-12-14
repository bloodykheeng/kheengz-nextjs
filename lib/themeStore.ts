"use client";

import { useEffect, useSyncExternalStore } from "react";
import Cookies from "js-cookie";
import { THEME_COOKIE } from "@/lib/authCookies";

export type Theme = "light" | "dark";

/*
 * Light or dark, one choice per person for the whole site (D43): the dashboards, the sign-in pages and the
 * storefront. The cookie is the store, read in the browser only, so the server renders light and the browser switches
 * after hydration without a mismatch (useSyncExternalStore); lib/themeBoot.ts puts the class on before the first paint.
 */

const listeners = new Set<() => void>();
function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
const readTheme = (): Theme => (Cookies.get(THEME_COOKIE) === "dark" ? "dark" : "light");
const serverTheme = (): Theme => "light";

/** Puts the theme on <html> (Tailwind's `dark:` variant, the storefront's dark tokens, native controls) and Highcharts. */
export function applyTheme(theme: Theme): void {
  const isDark = theme === "dark";
  const html = document.documentElement;

  html.classList.toggle("dark", isDark);
  html.classList.toggle("light", !isDark);
  html.style.colorScheme = theme;
  html.setAttribute("data-theme", theme);

  document.body.classList.toggle("highcharts-dark", isDark);
  document.body.classList.toggle("highcharts-light", !isDark);
}

export function setTheme(next: Theme): void {
  Cookies.set(THEME_COOKIE, next, { expires: 365, sameSite: "lax" });
  listeners.forEach((listener) => listener());
}

/** The chosen theme, kept on <html> while the caller is on screen. */
export function useThemeChoice(): Theme {
  const theme = useSyncExternalStore(subscribe, readTheme, serverTheme);
  useEffect(() => {
    applyTheme(theme);
  }, [theme]);
  return theme;
}
