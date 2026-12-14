import { THEME_COOKIE } from "@/lib/authCookies";

/**
 * Runs before the first paint (an inline script in the root layout): when the viewer chose dark, it puts the dark
 * class on <html> at once, so there is no light flash while React loads. On every page: the choice is the site's,
 * dashboards and storefront alike (D43). After that, lib/themeStore.ts owns the theme.
 *
 * A plain module, not the "use client" store: a server layout importing a string from a client module gets a client
 * reference, not the string.
 */
export const THEME_BOOT_SCRIPT = [
  "try{",
  `if(document.cookie.split("; ").indexOf("${THEME_COOKIE}=dark")>-1){`,
  'var h=document.documentElement;h.classList.add("dark");h.style.colorScheme="dark";',
  "}}catch(e){}",
].join("");
