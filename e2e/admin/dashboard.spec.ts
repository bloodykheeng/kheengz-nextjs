import { test, expect } from "@playwright/test";

/** The Admin's foundation screens open and show real data from the local API. */
test("the dashboard offers the Admin's shortcuts", async ({ page }) => {
  await page.goto("/dashboard");

  for (const name of ["Vendors", "Money", "Users", "Roles & permissions", "Queues", "Audit trail"]) {
    await expect(page.getByRole("main").getByRole("link", { name: new RegExp(name) })).toBeVisible();
  }
  // No made-up figures: sales show once there is a real report behind them.
  await expect(page.getByText("No sales yet")).toHaveCount(0);
});

test("the figures follow the period, and a card's arrow opens the orders it counted", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: /The marketplace/ })).toBeVisible();
  const period = page.getByRole("group", { name: "Period and shop" });
  await expect(period).toBeVisible();
  await expect(page.getByText("Value ordered", { exact: true })).toBeVisible();

  // A preset is in the address, so a reload or a shared link keeps it.
  await period.getByRole("button", { name: "Week" }).click();
  await expect(page).toHaveURL(/period=week/);
  await expect(page.getByLabel("Showing").first()).toBeVisible();

  // The Orders card's arrow: the orders list with the same window, said in words, and a way back to every order.
  const arrow = page.getByRole("link", { name: "Open the orders placed" }).first();
  await expect(arrow).toHaveAttribute("href", /\/dashboard\/orders\?moved=placed&from=\d{4}-\d{2}-\d{2}&to=\d{4}-\d{2}-\d{2}/);
  await page.goto((await arrow.getAttribute("href"))!);
  await expect(page.getByText(/^Placed \d/)).toBeVisible();
  await page.getByRole("button", { name: "Every order" }).click();
  await expect(page).not.toHaveURL(/moved=/);
});

test("Users lists the seeded Admin", async ({ page }) => {
  await page.goto("/dashboard/users");

  await expect(page.getByRole("heading", { name: "Users" })).toBeVisible();
  await expect(page.getByRole("cell", { name: /admin@kheengz\.com/ })).toBeVisible();
});

test("Roles & permissions shows Admin, Staff and Vendor", async ({ page }) => {
  await page.goto("/dashboard/roles");

  for (const role of ["Admin", "Staff", "Vendor"]) {
    await expect(page.getByText(role, { exact: true }).first()).toBeVisible();
  }
});

test("the audit trail shows sign-ins, where they came from, and credits DB-IP", async ({ page }) => {
  // The list opens on everything, newest first (dashboard-patterns §26), so the suite's own records come first;
  // sign-ins are a search away, carried in the address.
  await page.goto("/dashboard/audit-trail?search=logged%20in");

  await expect(page.getByText(/logged in/).first()).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "Where" })).toBeVisible();
  await expect(page.getByRole("link", { name: "IP Geolocation by DB-IP" })).toHaveAttribute("href", "https://db-ip.com");
});

test("Queues opens on the waiting jobs", async ({ page }) => {
  await page.goto("/dashboard/queues");
  await expect(page.getByRole("heading", { name: /Queues/ })).toBeVisible();
});

test("dark mode switches the dashboard and stays after a reload", async ({ page }) => {
  await page.goto("/dashboard");
  await page.getByRole("button", { name: /dark|theme/i }).first().click();
  await expect(page.locator("html")).toHaveClass(/dark/);

  await page.reload();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.screenshot({ path: "test-results/dashboard-dark.png" });

  // Back to light for the next run.
  await page.getByRole("button", { name: /light|theme/i }).first().click();
  await expect(page.locator("html")).not.toHaveClass(/dark/);
});
