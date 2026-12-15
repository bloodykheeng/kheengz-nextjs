import { test, expect, type Page } from "@playwright/test";
import { freshNin, smsCodeFor, verificationCodeFor } from "../helpers/laravel";
import { solidPng } from "../helpers/png";

/**
 * A seller's whole way in (D31, D35), through the real screens and the local API: apply on /sell,
 * confirm the email code, upload both ID sides, add a Mobile Money number in their own name, open a
 * shop, choose where it is paid and send it for review. Then the Admin approves the vendor and the
 * shop, and the shop is Active. The seller lists a product with options and a photo and puts it on
 * sale, asking for a missing category on the way, and receives stock; dresses the shop (colours,
 * tagline, a Questions block) and a buyer finds it on the storefront, picks a colour and can order.
 * The seller delivers across Kampala; a buyer on a phone orders two through the cart and checkout (code
 * by SMS), the shop confirms, sends it out with a new rider and marks it delivered, and the buyer tracks
 * it. Another buyer pays by Mobile Money in the sandbox (declined, then paid through the other wallet); the shop
 * sees the order only once paid, cancels it, and pays what it then owes by a prompt; Kheengz records the refund.
 * The Admin adds the category and takes the product down. The throwaway e2e-… account and its vendor go at teardown.
 */
const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL ?? "admin@kheengz.com";
const PASSWORD = process.env.E2E_PASSWORD ?? "Kheengz@2026";
const stamp = `${Date.now()}`.slice(-7);
const SELLER = { name: "Aisha Nakato", email: `e2e-seller-${stamp}@example.com`, phone: `07720${stamp.slice(-5)}0`.slice(0, 10) };
const SHOP = { name: `E2E Basins ${stamp}`, slug: `e2e-basins-${stamp}` };
const PRODUCT = `Round Basin ${stamp}`;
const REQUESTED = `Water filters ${stamp}`;
// A buyer's phone of their own each run, so the code limits per phone never carry over.
const BUYER = { name: "Grace Atim", phone: `0772${stamp.slice(-6)}` };
const PAYER = { name: "Peter Okello", phone: `0773${stamp.slice(-6)}` };

test.describe.configure({ mode: "serial" });

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByPlaceholder(/email/i).fill(email);
  await page.locator('input[type="password"]').fill(password);
  await page.getByRole("button", { name: /sign in/i }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
}

/** Every form asks "Confirm submission" before it saves (components/dashboard/ConfirmAction.tsx). */
async function confirmSave(page: Page) {
  await page.getByRole("dialog", { name: "Confirm submission" }).getByRole("button", { name: "Yes, save" }).click();
}

/** Names in tables are plain text; the row's eye opens it (coding-notes navigation rule 6). */
async function openRow(page: Page, text: string | RegExp) {
  await page.getByRole("row").filter({ hasText: text }).first().getByRole("button", { name: "View details" }).click();
}

/**
 * The buyer types their place and picks it (D42). Eleven places are called Ntinda; each option says where it is,
 * so the buyer picks the parish in Kampala, not a village near Jinja.
 */
async function chooseNtinda(buyer: Page) {
  await buyer.getByRole("combobox", { name: "Your area" }).fill("Ntinda");
  await buyer.getByRole("option", { name: /^Ntinda\s*Parish in Nakawa division, Kampala/ }).click();
  await expect(buyer.getByText("Ntinda, Nakawa division, Kampala, Buganda")).toBeVisible();
}

async function uploadPaper(page: Page, label: string) {
  const row = page.getByRole("listitem").filter({ hasText: label });
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), row.getByRole("button", { name: "Upload" }).click()]);
  await chooser.setFiles({ name: "id.png", mimeType: "image/png", buffer: Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000000", "hex") });
  await expect(row.getByRole("button", { name: "Replace" })).toBeVisible();
}

test("a seller applies, sets up a shop and sends it for review", async ({ page }) => {
  await page.goto("/sell");
  await page.getByLabel("Full name").fill(SELLER.name);
  await page.getByLabel("Email").fill(SELLER.email);
  await page.getByLabel("Phone").fill(SELLER.phone);
  await page.getByLabel("Password", { exact: true }).fill("Basins2026");
  await page.getByLabel("Password again").fill("Basins2026");
  await page.getByLabel("Business name").fill(SELLER.name);
  await page.getByLabel("National ID Number (NIN)").fill(freshNin());
  await page.getByText(/I agree to the Seller Terms/).click();
  await page.getByRole("button", { name: "Apply to sell" }).click();

  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  await page.getByPlaceholder("Enter the 6-digit code").fill(verificationCodeFor(SELLER.email));
  await page.getByRole("button", { name: /confirm|verify/i }).click();

  await expect(page).toHaveURL(/\/dashboard\/vendor$/);
  await expect(page.getByText(/Before we can check your business, add/)).toBeVisible();

  await uploadPaper(page, "National ID (front)");
  await uploadPaper(page, "National ID (back)");
  await expect(page.getByText("Complete")).toBeVisible();

  await page.getByRole("button", { name: "Add" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Add a payout destination" });
  await dialog.getByLabel("Mobile Money number").fill(SELLER.phone);
  await dialog.getByRole("button", { name: "Save" }).click();
  await confirmSave(page);
  await expect(page.getByText(/MTN Mobile Money/).first()).toBeVisible();
  await expect(page.getByText("Verified").first()).toBeVisible();

  await page.getByRole("button", { name: "Open a shop" }).first().click();
  const shopDialog = page.getByRole("dialog", { name: "Open a shop" });
  await shopDialog.getByLabel("Shop name").fill(SHOP.name);
  await shopDialog.getByLabel("Web address").fill(SHOP.slug);
  await shopDialog.locator(".p-dropdown").filter({ hasText: "Choose a type" }).click();
  await page.getByRole("option", { name: "Household & home" }).click();
  await shopDialog.getByLabel(/^Address/).fill("Plot 12, Kikuubo Lane");
  await shopDialog.getByLabel("Area").fill("Kikuubo");
  await shopDialog.getByRole("button", { name: "Save as draft" }).click();
  await confirmSave(page);

  await expect(page).toHaveURL(/\/dashboard\/shops\/[0-9a-z]{26}$/);
  await expect(page.getByRole("heading", { name: new RegExp(SHOP.name) })).toBeVisible();

  await page.locator(".p-dropdown").filter({ hasText: "Choose where it is paid" }).click();
  await page.getByRole("option", { name: /MTN Mobile Money/ }).click();
  const paidCard = page.locator("section").filter({ has: page.getByRole("heading", { name: "Where it is paid" }) });
  await expect(paidCard.locator("p").filter({ hasText: /MTN Mobile Money/ })).toBeVisible();

  await page.getByRole("button", { name: "Send for review" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Send for review" }).click();
  await expect(page.getByText("Pending review").first()).toBeVisible();
});

test("the Admin approves the vendor, then the shop, and the shop opens", async ({ page }) => {
  await signIn(page, ADMIN_EMAIL, PASSWORD);

  await page.goto(`/dashboard/vendors?search=${encodeURIComponent(SELLER.name)}&status=Pending`);
  await openRow(page, new RegExp(SELLER.name));
  await page.getByRole("button", { name: "Approve" }).first().click();
  await page.getByRole("dialog").getByRole("button", { name: "Approve" }).click();
  await expect(page.getByText("Approved").first()).toBeVisible();

  await page.getByRole("link", { name: new RegExp(SHOP.name) }).click();
  await page.getByRole("button", { name: "Approve" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Approve" }).click();
  await expect(page.getByRole("heading", { name: new RegExp(SHOP.name) }).getByText("Active")).toBeVisible();
  await expect(page.getByText("Approved").first()).toBeVisible();
});

test("the seller lists a product with options, asks for a category, and puts it on sale", async ({ page }) => {
  await signIn(page, SELLER.email, "Basins2026");
  await page.goto("/dashboard/shops");
  await openRow(page, new RegExp(SHOP.name));
  await page.getByRole("link", { name: "Products" }).click();
  await expect(page.getByText("No products yet. Add your first one.")).toBeVisible();

  await page.getByRole("button", { name: "Add product" }).click();
  await page.getByLabel(/^Name/).fill(PRODUCT);
  // The picker searches the server as you type (D42); each match shows its path.
  await page.getByText("Choose a category").click();
  await page.getByPlaceholder("Search categories").fill("basins");
  await page.getByRole("button", { name: /› Basins$/ }).click();
  await expect(page.getByText("Details buyers filter by")).toBeVisible();
  await page.getByLabel(/^Capacity/).pressSequentially("20");

  // Ask for a category the tree lacks, from the same form.
  await page.getByRole("button", { name: "No category fits? Ask for one." }).click();
  const ask = page.getByRole("dialog", { name: "Ask for a category" });
  await ask.getByLabel(/^Name/).fill(REQUESTED);
  await ask.getByRole("button", { name: "Ask" }).click();
  await confirmSave(page);
  await expect(page.getByText(/We will tell you when/)).toBeVisible();

  await page.getByRole("button", { name: "Add options" }).click();
  await page.getByLabel("Values").fill("Red");
  await page.getByLabel("Values").press("Enter");
  await page.getByLabel("Values").fill("Blue");
  await page.getByLabel("Values").press("Enter");
  await expect(page.getByText("2 variants")).toBeVisible();
  await page.getByLabel("One price for all variants").pressSequentially("6000");
  await page.getByRole("button", { name: "Apply" }).click();
  await page.getByRole("button", { name: "Save as draft" }).click();
  await confirmSave(page);

  await expect(page).toHaveURL(/\/dashboard\/products\/[0-9a-z]{26}$/);
  await expect(page.getByRole("heading", { name: new RegExp(PRODUCT) })).toBeVisible();

  // Not without a photo.
  await page.getByRole("button", { name: "Put on sale" }).click();
  await expect(page.getByText(/Add at least one photo: buyers do not buy/)).toBeVisible();

  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.getByRole("button", { name: "Upload photos" }).click()]);
  await chooser.setFiles({ name: "basin.png", mimeType: "image/png", buffer: solidPng() });
  await expect(page.getByText("Cover")).toBeVisible();

  await page.getByRole("button", { name: "Put on sale" }).click();
  await expect(page.getByText("On sale: buyers can find it.")).toBeVisible();

  // Stock: ten red basins come in at the shop; the blue ones have none.
  await page.getByRole("button", { name: "Record", exact: true }).click();
  const record = page.getByRole("dialog", { name: "Record stock" });
  await record.locator(".p-dropdown").first().click();
  await page.locator(".p-dropdown-item").filter({ hasText: "Red" }).click();
  await record.getByLabel("Quantity").pressSequentially("10");
  await record.getByRole("button", { name: "Save" }).click();
  await confirmSave(page);
  await expect(page.getByText("10 pieces")).toBeVisible();

  // The way back to the shop's products is the bordered back button at the top (dashboard-patterns §25).
  await page.getByRole("main").getByRole("link", { name: "Products", exact: true }).click();
  await expect(page.getByText("10 available")).toBeVisible();
  await page.getByRole("button", { name: "Stock" }).click();
  // The state tabs come before the rows, which may also say "Out of stock".
  await page.getByText("Out of stock", { exact: true }).first().click();
  await expect(page.getByRole("row").filter({ hasText: "Blue" })).toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: "Red" })).toHaveCount(0);
});

test("the seller dresses the shop and a buyer finds it, picks a colour and can order", async ({ page }) => {
  await signIn(page, SELLER.email, "Basins2026");
  await page.goto("/dashboard/shops");
  await openRow(page, new RegExp(SHOP.name));
  await page.getByRole("link", { name: "Look and homepage" }).click();
  await expect(page.getByRole("heading", { name: "Look and homepage" })).toBeVisible();

  // A colour buyers could not read is caught as it is typed; a ready palette is.
  const main = page.getByPlaceholder(/#0E5E45 \(default\)/);
  await main.fill("#F7C531");
  await expect(page.getByText(/Too light to read on white/)).toBeVisible();
  await page.getByRole("button", { name: "Busuuti" }).click();
  await expect(page.getByText(/Reads well on white/)).toBeVisible();
  await page.getByLabel("Tagline").fill("Basins for every home");
  await page.getByRole("button", { name: "Save look" }).click();
  await confirmSave(page);
  await expect(page.getByText("Saved. Buyers see the new look now.")).toBeVisible();

  // A Questions block, moved up one place.
  await page.getByRole("button", { name: "Add block" }).click();
  await page.getByRole("menuitem", { name: "Questions" }).click();
  const block = page.getByRole("dialog", { name: "Add a Questions block" });
  await block.getByLabel("Question 1", { exact: true }).fill("Do you deliver?");
  await block.getByLabel("Answer 1", { exact: true }).fill("Yes, by boda anywhere in Kampala.");
  await block.getByRole("button", { name: "Add block" }).click();
  await confirmSave(page);
  await expect(page.getByText("Questions block added.")).toBeVisible();
  await page.getByRole("button", { name: "Move Questions up" }).click();
  const homepage = page.locator("section").filter({ has: page.getByRole("heading", { name: "Homepage" }) });
  await expect(homepage.getByRole("listitem").nth(3)).toContainText("Questions");
  await expect(homepage.getByRole("listitem").nth(4)).toContainText("Visit us");

  // The buyer's side: the shop in its own colours, the product in its row, the question answered.
  await page.goto(`/shop/${SHOP.slug}`);
  await expect(page.getByRole("heading", { level: 1, name: SHOP.name })).toBeVisible();
  await expect(page.getByText("Basins for every home").first()).toBeVisible();
  const primary = await page.locator(".shop-scope").first().evaluate((el) => getComputedStyle(el).getPropertyValue("--shop-primary").trim());
  expect(primary).toBe("#B0175E");
  await page.getByText("Do you deliver?").click();
  await expect(page.getByText("Yes, by boda anywhere in Kampala.")).toBeVisible();

  await page.screenshot({ path: "test-results/storefront-shop-desktop.png", fullPage: true });

  await page.getByRole("link", { name: new RegExp(PRODUCT) }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: PRODUCT })).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "In stock" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Buy now" })).toBeVisible();
  await expect(page.getByRole("link", { name: `Ask ${SHOP.name} on WhatsApp` })).toHaveAttribute("href", /^https:\/\/wa\.me\/\d+\?text=/);
  await page.getByRole("button", { name: "Blue" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Sold out" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Buy now" })).toHaveCount(0);
  await page.screenshot({ path: "test-results/storefront-product-desktop.png", fullPage: true });

  // On a phone, nothing scrolls sideways.
  await page.setViewportSize({ width: 393, height: 852 });
  for (const [name, path] of [["shop", `/shop/${SHOP.slug}`], ["product", page.url()]]) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    await page.screenshot({ path: `test-results/storefront-${name}-393.png`, fullPage: true });
  }

  // And the marketplace's search finds it.
  await page.goto(`/search?q=${encodeURIComponent(PRODUCT)}`);
  await expect(page.getByRole("heading", { name: /1 result for/ })).toBeVisible();
});

test("a buyer on a phone orders through the cart, the shop delivers it, and the buyer tracks it", async ({ page, browser }) => {
  // The seller delivers everywhere in Kampala: terms on the district cover every place in it (D42).
  await signIn(page, SELLER.email, "Basins2026");
  await page.goto("/dashboard/shops");
  await openRow(page, new RegExp(SHOP.name));
  await page.getByRole("link", { name: "Delivery" }).click();
  await expect(page.getByRole("heading", { name: "Delivery", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Add a place" }).click();
  const add = page.getByRole("dialog", { name: "Add a place" });
  await add.getByText("Choose a place").click();
  await page.getByPlaceholder("Search places").fill("Kampala");
  // 36 places carry the name; the district comes first, then the parish and villages, each saying where it is.
  await page.getByRole("button", { name: /^Kampala, Buganda\s*District$/ }).click();
  await add.getByLabel(/^Fee/).fill("5000");
  await add.getByRole("button", { name: "Save" }).click();
  await confirmSave(page);
  await expect(page.getByText("Delivering to Kampala.")).toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: "UGX 5,000, Same day" })).toBeVisible();

  // The buyer, on a phone with no account: two red basins into the cart, then checkout.
  const phone = await browser.newContext({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true });
  const buyer = await phone.newPage();
  await buyer.goto(`/shop/${SHOP.slug}`);
  await buyer.getByRole("link", { name: new RegExp(PRODUCT) }).first().click();
  await buyer.getByRole("button", { name: "Red" }).click();
  await buyer.getByLabel("Quantity").fill("2");
  await buyer.getByRole("button", { name: "Add to cart" }).click();
  await expect(buyer.getByText("Added to your cart.")).toBeVisible();
  await expect(buyer.getByRole("link", { name: "Cart, 1 item" }).first()).toBeVisible();
  await buyer.getByRole("link", { name: "View cart" }).click();
  // Buying stays in the shop (D43): its own cart, in its frame.
  await expect(buyer).toHaveURL(new RegExp(`/shop/${SHOP.slug}/cart$`));
  await expect(buyer.getByRole("heading", { name: SHOP.name })).toBeVisible();
  await expect(buyer.getByRole("link", { name: "Keep shopping" })).toHaveAttribute("href", `/shop/${SHOP.slug}`);
  expect(await buyer.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await buyer.getByRole("link", { name: "Check out" }).click();

  await buyer.getByLabel("Your phone number").fill(BUYER.phone);
  await buyer.getByRole("button", { name: "Send code" }).click();
  await expect(buyer.getByLabel(/^Enter the code we sent to/)).toBeVisible(); // sent: the API has logged it
  await buyer.getByLabel(/^Enter the code we sent to/).fill(smsCodeFor(`256${BUYER.phone.slice(1)}`));
  await buyer.getByRole("button", { name: "Confirm", exact: true }).click();
  await chooseNtinda(buyer);
  await buyer.getByLabel(/^Street, building or landmark/).fill("Plot 4, Ntinda Road, blue gate");
  await expect(buyer.getByRole("radio", { name: /Deliver to me/ })).toBeChecked();
  await buyer.getByLabel(/^Your name/).fill(BUYER.name);
  expect(await buyer.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await buyer.screenshot({ path: "test-results/checkout-393.png", fullPage: true });
  await buyer.getByRole("button", { name: /^Place order, UGX/ }).click();

  await expect(buyer.getByRole("heading", { name: "Thank you, Grace." })).toBeVisible();
  await expect(buyer).toHaveURL(new RegExp(`/shop/${SHOP.slug}/orders/KZ\\d+\\?placed=1$`));
  const number = new URL(buyer.url()).pathname.split("/").pop()!;
  expect(number).toMatch(/^KZ\d+$/);
  await expect(buyer.getByRole("link", { name: "Cart", exact: true }).first()).toBeVisible(); // the cart emptied

  // The shop: confirm, send out with a rider added on the spot, delivered.
  await page.goto("/dashboard/orders");
  await openRow(page, `${number}-1`);
  await page.getByRole("button", { name: "Confirm order" }).click();
  await page.getByRole("dialog", { name: `Confirm order: ${number}-1?` }).getByRole("button", { name: "Confirm order" }).click();
  await expect(page.getByText(`${number}-1 is Confirmed.`)).toBeVisible();
  await page.getByRole("button", { name: "Send out" }).click();
  const send = page.getByRole("dialog", { name: `Send out ${number}-1` });
  // A new vendor has no riders yet, so the dialog asks for one straight away (no list to pick from).
  await expect(send.locator(".p-dropdown")).toHaveCount(0);
  await send.getByLabel(/^Rider's name/).fill("Musa Kato");
  await send.getByLabel(/^Rider's phone/).fill("0700 123456");
  await send.getByRole("button", { name: "Send out" }).click();
  await expect(page.getByText(`${number}-1 is Out for delivery.`)).toBeVisible();
  await page.getByRole("button", { name: "Delivered" }).click();
  await page.getByRole("dialog", { name: `Delivered: ${number}-1?` }).getByRole("button", { name: "Delivered" }).click();
  await expect(page.getByText(`${number}-1 is Delivered.`)).toBeVisible();
  await page.goto("/dashboard/riders");
  await expect(page.getByRole("row").filter({ hasText: "Musa Kato" })).toContainText("1");

  // Anyone with the number and phone can track it; the street stays hidden.
  const stranger = await browser.newContext({ viewport: { width: 393, height: 852 } });
  const track = await stranger.newPage();
  await track.goto(`/track?order=${number}`);
  await track.getByLabel("Phone number used").fill(BUYER.phone);
  await track.getByRole("button", { name: "Track" }).click();
  await expect(track.getByText("Delivered. Thank you for buying.")).toBeVisible();
  await expect(track.getByText("Plot 4, Ntinda Road")).toHaveCount(0);
  await stranger.close();
  await phone.close();
});

test("a buyer pays by Mobile Money, the shop cancels, pays what it then owes, and Kheengz refunds the buyer", async ({ page, browser }) => {
  // The buyer, on a phone: one basin delivered, paid now by Mobile Money (the sandbox plays the phone).
  const phone = await browser.newContext({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true });
  const buyer = await phone.newPage();
  await buyer.goto(`/shop/${SHOP.slug}`);
  await buyer.getByRole("link", { name: new RegExp(PRODUCT) }).first().click();
  await buyer.getByRole("button", { name: "Red" }).click();
  await buyer.getByRole("button", { name: "Buy now" }).click();
  await buyer.getByLabel("Your phone number").fill(PAYER.phone);
  await buyer.getByRole("button", { name: "Send code" }).click();
  await expect(buyer.getByLabel(/^Enter the code we sent to/)).toBeVisible();
  await buyer.getByLabel(/^Enter the code we sent to/).fill(smsCodeFor(`256${PAYER.phone.slice(1)}`));
  await buyer.getByRole("button", { name: "Confirm", exact: true }).click();
  await chooseNtinda(buyer);
  await buyer.getByLabel(/^Street, building or landmark/).fill("Plot 4, Ntinda Road, blue gate");
  await buyer.getByRole("radio", { name: /Pay now by Mobile Money/ }).check();
  await expect(buyer.getByRole("heading", { name: /^Paying UGX [\d,]+ now$/ })).toBeVisible();
  await buyer.getByLabel(/^Your name/).fill(PAYER.name);
  expect(await buyer.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await buyer.getByRole("button", { name: /^Place order and pay UGX/ }).click();

  await expect(buyer.getByRole("heading", { name: /^One step left: pay for order KZ\d+$/ })).toBeVisible();
  const number = new URL(buyer.url()).pathname.split("/").pop()!;
  const part = `${number}-1`;

  // The shop does not see it before the money lands.
  await signIn(page, SELLER.email, "Basins2026");
  await page.goto("/dashboard/orders");
  await expect(page.getByRole("row").filter({ hasText: part })).toHaveCount(0);

  // Declined on the phone, then paid through the other wallet.
  await buyer.getByRole("button", { name: "Decline" }).click();
  // By its words: after a client navigation Next's route announcer is an alert too.
  await expect(buyer.getByRole("alert").filter({ hasText: "did not go through" })).toContainText("The payment did not go through. The payment was declined on the phone.");
  await buyer.getByRole("radio", { name: "OlyCash" }).check();
  await buyer.getByRole("button", { name: /^Send the prompt for UGX/ }).click();
  await expect(buyer.getByText("Through OlyCash.", { exact: false })).toBeVisible();
  await buyer.getByRole("button", { name: "Approve" }).click();
  await expect(buyer.getByRole("heading", { name: "Thank you, Peter." })).toBeVisible();
  await expect(buyer.getByText("Paid by Mobile Money")).toBeVisible();

  // Now the shop has it, paid; it cancels, and is warned the buyer is refunded from its balance.
  await page.reload();
  await openRow(page, part);
  await expect(page.getByText("Mobile Money (OlyCash)")).toBeVisible();
  await page.getByRole("button", { name: "Cancel order" }).click();
  const cancel = page.getByRole("dialog", { name: `Cancel ${part}?` });
  await expect(cancel).toContainText("Kheengz refunds it in full and it comes off the shop's balance");
  await cancel.getByRole("textbox").fill("Out of red ones today");
  await cancel.getByRole("button", { name: "Cancel order" }).click();
  await expect(page.getByText(`${part} is Cancelled.`)).toBeVisible();
  await expect(page.getByText(/owed to the buyer$/)).toBeVisible();

  // The sale was paid out, so the refund leaves the shop owing; it pays by a prompt to its phone.
  await page.goto("/dashboard/shops");
  await openRow(page, new RegExp(SHOP.name));
  await page.getByRole("link", { name: "Money" }).click();
  await expect(page.getByText("Owed to Kheengz")).toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: "Refund" }).first()).toBeVisible();
  await page.getByRole("button", { name: /^Send a prompt for UGX/ }).click();
  await page.getByRole("dialog", { name: /^Pay UGX [\d,]+\?$/ }).getByRole("button", { name: "Send the prompt" }).click();
  await page.getByRole("button", { name: "Approve" }).click();
  await expect(page.getByText("Held for the shop")).toBeVisible();
  await page.screenshot({ path: "test-results/shop-money.png", fullPage: true });

  // Kheengz sends the buyer's money back from OlyCash, then records it.
  const office = await browser.newContext();
  const admin = await office.newPage();
  await signIn(admin, ADMIN_EMAIL, PASSWORD);
  await admin.goto("/dashboard/refunds");
  await admin.getByRole("row").filter({ hasText: part }).getByRole("button", { name: "Record the refund" }).click();
  const refund = admin.getByRole("dialog", { name: "Record a refund" });
  await expect(refund).toContainText("from OlyCash's own dashboard");
  await refund.getByLabel(/^Refund reference/).fill(`OLY-E2E-${stamp}`);
  await refund.getByRole("button", { name: "Record it" }).click();
  await confirmSave(admin);
  await expect(admin.getByText("Refund recorded.")).toBeVisible();
  await admin.goto("/dashboard/refunds?view=sent");
  await expect(admin.getByRole("row").filter({ hasText: part })).toContainText(`OLY-E2E-${stamp}`);
  await office.close();

  // The buyer's page says it is refunded.
  await buyer.reload();
  await expect(buyer.getByText("Cancelled. You paid for it, so it is refunded.")).toBeVisible();
  await phone.close();
});

test("the Admin answers the request and takes a product down", async ({ page }) => {
  await signIn(page, ADMIN_EMAIL, PASSWORD);

  await page.goto("/dashboard/catalogue/requests");
  const row = page.getByRole("row").filter({ hasText: REQUESTED });
  await row.getByRole("button", { name: "Add it" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Add and tell the shop" }).click();
  await confirmSave(page);
  await expect(page.getByText("Added. We told the shop.")).toBeVisible();

  await page.goto("/dashboard/shops");
  await openRow(page, new RegExp(SHOP.name));
  await page.getByRole("link", { name: "Products" }).click();
  await openRow(page, new RegExp(PRODUCT));
  await page.getByRole("button", { name: "Take down" }).click();
  await page.getByRole("dialog").getByLabel(/^Reason/).fill("The photo does not show the product.");
  await page.getByRole("dialog").getByRole("button", { name: "Take down" }).click();
  await expect(page.getByText(/Kheengz took this product down: The photo does not show the product./)).toBeVisible();
});
