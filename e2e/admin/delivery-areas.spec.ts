import { test, expect } from "@playwright/test";

/**
 * Kheengz's places opened one level at a time (D42): the countries, a level down with the trail back, and a search
 * through all 84,000 seeded places (UgandaPlacesSeeder) showing where each match is, the district before the
 * villages named after it. Then the place requests page, which opens on every request (no hidden filter). As the
 * Admin. Read-only: nothing is saved.
 */
test("places open level by level, and a search shows where each match is", async ({ page }) => {
  await page.goto("/dashboard/delivery-areas");
  const table = page.locator("table");
  await expect(table.getByRole("button", { name: "Uganda", exact: true })).toBeVisible();
  // Only the countries: Kampala sits two levels down.
  await expect(table.getByText("Kampala", { exact: true })).toHaveCount(0);

  await table.getByRole("button", { name: "Uganda", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Uganda" })).toBeVisible();
  await table.getByRole("button", { name: "Buganda", exact: true }).click();
  // Buganda's districts, five to a page, by name.
  await expect(table.getByText("District", { exact: true }).first()).toBeVisible();
  await expect(table.locator("tbody tr")).toHaveCount(5);
  const trail = page.getByRole("navigation", { name: "Where you are" });
  await expect(trail.locator("[aria-current=page]")).toHaveText("Buganda");
  await trail.getByRole("link", { name: "All countries" }).click();
  await expect(page).toHaveURL(/\/dashboard\/delivery-areas$/);

  await page.getByLabel("Search places").fill("Kampala");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page).toHaveURL(/search=Kampala/);
  const firstRow = table.locator("tbody tr").first();
  await expect(firstRow).toContainText("Kampala");
  await expect(firstRow).toContainText("District");
  await expect(firstRow).toContainText("in Uganda › Buganda");
});

test("place requests open on every request, with the way back to the places", async ({ page }) => {
  await page.goto("/dashboard/delivery-areas");
  await page.locator("main").getByRole("link", { name: "Requests", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Place requests" })).toBeVisible();
  await expect(page).toHaveURL(/\/dashboard\/delivery-areas\/requests$/);
  await expect(page.getByRole("link", { name: /Delivery areas/ }).first()).toBeVisible();
});
