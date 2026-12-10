import { test, expect, type Page } from "@playwright/test";

/**
 * The sidebar, regrouped 10 Dec 2026 (lib/menuItems.ts; coding-notes nextjs/dashboard-sidebar-groups.md): small
 * headings, what is opened every day standing alone, Money, Catalogue, Setup and System folded. As the Admin, who
 * sees the longest menu. Read-only: nothing is saved. Copied from NICE's e2e/admin/sidebar.spec.ts.
 */
test.use({ viewport: { width: 1366, height: 768 } }); // a common laptop screen

const sidebar = (page: Page) => page.locator("aside");
const FOLDERS = ["Money", "Catalogue", "Setup", "System"];

async function openDashboard(page: Page) {
  await page.goto("/dashboard");
  await expect(sidebar(page).getByRole("link", { name: "Dashboard", exact: true })).toBeVisible();
}

test("everything folded fits a laptop screen, under two headings", async ({ page }) => {
  await openDashboard(page);
  const aside = sidebar(page);
  for (const heading of ["Marketplace", "Administration"]) {
    await expect(aside.getByText(heading, { exact: true })).toBeVisible();
  }
  for (const folder of FOLDERS) {
    await expect(aside.getByRole("button", { name: folder, exact: true })).toHaveAttribute("aria-expanded", "false");
  }
  // Folded, their pages are not rows of their own.
  for (const page_ of ["Payments", "Categories", "Platform settings", "Audit trail"]) {
    await expect(aside.getByRole("link", { name: page_, exact: true })).toHaveCount(0);
  }

  // The last row is on the screen without scrolling the menu.
  const box = await aside.getByRole("button", { name: "System", exact: true }).boundingBox();
  expect(box && box.y + box.height).toBeLessThanOrEqual(768);
  const nav = aside.locator("nav");
  expect(await nav.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(0);

  await page.screenshot({ path: "test-results/screens/sidebar-folded.png", clip: { x: 0, y: 0, width: 420, height: 768 } });
});

test("a folder opens its pages, and the page you are on keeps it open with one row lit", async ({ page }) => {
  await openDashboard(page);
  const aside = sidebar(page);

  await aside.getByRole("button", { name: "Money", exact: true }).click();
  for (const name of ["Overview", "Payments", "Payouts", "Refunds"]) {
    await expect(aside.getByRole("link", { name, exact: true })).toBeVisible();
  }
  await aside.getByRole("link", { name: "Payments", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard\/payments$/);
  await expect(page.getByRole("heading", { name: "Payments", level: 1 })).toBeVisible();

  // After the navigation Money is still open; Payments is the one current row, Money only takes the colour.
  const money = aside.getByRole("button", { name: "Money", exact: true });
  await expect(money).toHaveAttribute("aria-expanded", "true");
  await expect(aside.getByRole("link", { name: "Payments", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(money).not.toHaveClass(/sidebar-active-bg/);

  // Opened straight from the address bar, the folder holding the page opens itself.
  await page.goto("/dashboard/platform-settings");
  await expect(aside.getByRole("button", { name: "Setup", exact: true })).toHaveAttribute("aria-expanded", "true");
  await expect(aside.getByRole("link", { name: "Platform settings", exact: true })).toHaveAttribute("aria-current", "page");

  await page.screenshot({ path: "test-results/screens/sidebar-open.png", clip: { x: 0, y: 0, width: 420, height: 768 } });
});

test("docked to icons, a folder's icon opens the sidebar with its pages out", async ({ page }) => {
  await openDashboard(page);
  await page.getByRole("button", { name: "Dock sidebar" }).click();
  const aside = sidebar(page);
  await expect(aside.getByText("Marketplace", { exact: true })).toHaveCount(0);

  await aside.getByRole("button", { name: "Money" }).click();
  await expect(aside.getByRole("link", { name: "Refunds", exact: true })).toBeVisible();
});
