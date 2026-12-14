import { test, expect } from "@playwright/test";

/**
 * The storefront's front door: what a buyer sees first, how sellers find the sign-in, and the
 * rule that storefront pages never download PrimeReact's dashboard theme (app/globals.css,
 * components/auth/PrimeReactTheme.tsx).
 */
test("the home page greets buyers, points sellers to sign in, and loads no dashboard theme", async ({ page }) => {
  const themeRequests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/themes/lara-")) themeRequests.push(request.url());
  });

  await page.goto("/");

  await expect(page.getByRole("heading", { level: 1 })).toContainText("Pay on delivery.");
  await expect(page.getByText(/No account, no password/)).toBeVisible();
  await expect(page.getByRole("search").first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
  await expect(page.getByRole("banner").getByRole("link", { name: /Sell on/ })).toHaveAttribute("href", "/sell");
  expect(themeRequests).toEqual([]);
});

test("light or dark is the buyer's choice, kept after a reload (D43)", async ({ page }) => {
  await page.goto("/");
  const html = page.locator("html");
  await expect(html).not.toHaveClass(/\bdark\b/);

  await page.getByRole("button", { name: "Use dark mode" }).click();
  await expect(html).toHaveClass(/\bdark\b/);
  // The page itself turns dark, not only the class: the storefront's surface swaps (app/globals.css).
  const ground = await page.locator(".shop-scope").first().evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(ground).not.toBe("rgb(248, 245, 238)");

  await page.reload();
  await expect(html).toHaveClass(/\bdark\b/);
  await page.getByRole("button", { name: "Use light mode" }).click();
  await expect(html).not.toHaveClass(/\bdark\b/);
});

test("the home page fits a phone without sideways scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await page.goto("/");

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  await page.screenshot({ path: "test-results/home-393.png", fullPage: true });
});

test("an unknown page says so and offers the way home", async ({ page }) => {
  await page.goto("/no-such-page");

  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Go to the home page" })).toHaveAttribute("href", "/");
});

test("a shop's old /s/ address moves for good to /shop/, so links already shared still open", async ({ request }) => {
  const response = await request.get("/s/home-nest/p/round-basin?source=whatsapp", { maxRedirects: 0 });
  expect(response.status()).toBe(308);
  expect(new URL(response.headers().location ?? "", "http://localhost").pathname).toBe("/shop/home-nest/p/round-basin");
  expect(response.headers().location).toContain("source=whatsapp");
});

test("a shop or product that is not there answers 404, so search engines drop it", async ({ page }) => {
  // Shop and product pages are static and wait for their first build, so the status is decided before anything
  // is sent (docs/storefront.md). Production behaviour: `next dev` streams every page.
  test.skip(process.env.E2E_PRODUCTION !== "1", "Needs the production build (next build && next start, E2E_PRODUCTION=1).");

  for (const path of ["/shop/no-such-shop", "/shop/no-such-shop/p/a-basin"]) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(404);
    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  }
});
