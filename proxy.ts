import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { canAccessRoute, isDashboardRoute } from "@/lib/routeAccess";
import { AUTH_TOKEN_COOKIE, AUTH_PROFILE_COOKIE } from "@/lib/authCookies";

/**
 * Who may open which page, decided before the page renders.
 *
 * - **The dashboard** (`/dashboard/...`) needs a session, and each path must be listed in
 *   `lib/routeAccess.ts` under the role; anything unlisted goes to /not-found, so a new page is
 *   invisible until it is added there. AppSidebar filters the nav with the same list.
 * - **The sign-in pages** send someone already signed in on to the dashboard.
 * - **Everything else is the storefront**, open to everyone: buyers never sign in. A path that
 *   does not exist gets Next's own 404, never a seller's sign-in page.
 * - **A shop's own address** (`homenest.kheengz.com`, D19) shows that shop: `/`, `/p/...`, `/c/...`,
 *   `/search` and buying (`/cart`, `/checkout`, `/orders`, `/track`) are rewritten to the shop's pages under
 *   `/shop/homenest`, and the long form
 *   `/shop/homenest/...` that the app's own links use passes through as it is (lib/storefront/links.ts).
 * - **The old shop address** `/s/<shop>/...` (until 14 Dec 2026) redirects for good (308) to `/shop/<shop>/...`.
 *
 * The API checks every request again with its own permissions; this only spares people a page
 * they cannot use.
 */

const AUTH_PAGES = new Set(["/login", "/forgot-password", "/sell"]);

const SHOPS_DOMAIN = (process.env.NEXT_PUBLIC_SHOPS_DOMAIN || "kheengz.com").toLowerCase();
// Not shops: the platform's own names under the shops domain (the API's ShopSlug rule refuses them as slugs).
const NOT_SHOPS = new Set(["www", "api", "app", "admin", "dashboard"]);
// The shop's pages, and buying inside it (cart, checkout, orders, track), so a buyer on its address stays in it.
const SHOP_PATHS = /^\/(?:$|p\/|c\/|(?:search|cart|checkout|orders|track)(?:$|\/))/;

/** The shop a request's host names, if it is `<shop>.SHOPS_DOMAIN`. */
function shopFromHost(host: string | null): string | null {
  const name = (host ?? "").toLowerCase().replace(/:\d+$/, "");
  if (!name.endsWith(`.${SHOPS_DOMAIN}`)) return null;
  const shop = name.slice(0, -(SHOPS_DOMAIN.length + 1));
  return /^[a-z0-9-]+$/.test(shop) && !NOT_SHOPS.has(shop) ? shop : null;
}

function readRole(raw: string): string | null {
  try {
    const role = (JSON.parse(raw) as { role?: unknown })?.role;
    return typeof role === "string" && role ? role : null;
  } catch {
    return null;
  }
}

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Shops lived at `/s/<shop>` until 14 Dec 2026: links already shared keep working, moved for good.
  if (pathname.startsWith("/s/")) {
    const url = req.nextUrl.clone();
    url.pathname = `/shop/${pathname.slice(3)}`;
    return NextResponse.redirect(url, 308);
  }

  const shop = shopFromHost(req.headers.get("host"));
  if (shop && !pathname.startsWith(`/shop/${shop}`) && SHOP_PATHS.test(pathname)) {
    const url = req.nextUrl.clone();
    url.pathname = `/shop/${shop}${pathname === "/" ? "" : pathname}`;
    return NextResponse.rewrite(url);
  }

  const token = req.cookies.get(AUTH_TOKEN_COOKIE)?.value ?? "";
  const profileRaw = req.cookies.get(AUTH_PROFILE_COOKIE)?.value ?? "";
  const role = token && profileRaw ? readRole(profileRaw) : null;

  if (AUTH_PAGES.has(pathname)) {
    return role ? NextResponse.redirect(new URL("/dashboard", req.url)) : NextResponse.next();
  }

  if (!isDashboardRoute(pathname)) return NextResponse.next();

  if (!role) return NextResponse.redirect(new URL("/login", req.url));

  return canAccessRoute(role, pathname) ? NextResponse.next() : NextResponse.redirect(new URL("/not-found", req.url));
}

export const config = {
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
