import { test, expect } from "@playwright/test";

/**
 * The category tree opened one level at a time (D42): the top level, a level down with the trail back,
 * and a search through every level showing where each match sits. As the Admin, on the seeded tree
 * (CatalogueSeeder: Household & kitchen › Kitchen › Basins). Read-only: nothing is saved.
 */
test("the tree opens level by level and searches every level", async ({ page }) => {
  await page.goto("/dashboard/catalogue/categories");
  const table = page.locator("table");
  await expect(table.getByRole("button", { name: "Household & kitchen", exact: true })).toBeVisible();
  // Only the top level: Basins sits two levels down.
  await expect(table.getByText("Basins", { exact: true })).toHaveCount(0);

  await table.getByRole("button", { name: "Household & kitchen", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Household & kitchen" })).toBeVisible();
  await table.getByRole("button", { name: "Kitchen", exact: true }).click();
  await expect(table.getByText("Basins", { exact: true })).toBeVisible();

  const trail = page.getByRole("navigation", { name: "Where you are" });
  await expect(trail.locator("[aria-current=page]")).toHaveText("Kitchen");
  await trail.getByRole("link", { name: "All categories" }).click();
  await expect(page).toHaveURL(/\/dashboard\/catalogue\/categories$/);

  await page.getByLabel("Search categories").fill("basins");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(table.getByText("Basins", { exact: true })).toBeVisible();
  await expect(table.getByText("in Household & kitchen › Kitchen")).toBeVisible();
});
