/**
 * The Travel map: pin an album in the admin by clicking the map, publish it, and find it on
 * /travel, where hovering its pin shows the place and dates and clicking opens the album.
 * Creates its own album (E2E Trip …) and deletes it afterwards.
 *
 *   E2E_ADMIN_EMAIL=… E2E_ADMIN_PASSWORD=… npm run e2e -- travel
 */
import { expect, test, type Page } from "@playwright/test";
import { cleanupE2E } from "./cleanup";

try { process.loadEnvFile(".env"); } catch { /* env may come from the shell instead */ }

const EMAIL = process.env.E2E_ADMIN_EMAIL ?? process.env.ADMIN_EMAIL ?? "";
const PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? "";
const RUN = Date.now().toString(36);
const ALBUM = `E2E Trip ${RUN}`;

test.describe.configure({ mode: "serial" });
test.skip(!PASSWORD, "Set E2E_ADMIN_PASSWORD (and E2E_ADMIN_EMAIL) to run the travel test");

async function login(page: Page) {
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/login/);
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
}

/**
 * Wait until the editor has saved the change just made. It shows "Unsaved changes" for the
 * autosave delay first; waiting for that avoids reading the "Saved" left from before.
 */
async function waitForAutosave(page: Page) {
  await expect(page.getByText("Unsaved changes")).toBeVisible();
  await expect(page.getByText(/Unsaved changes|Saving…/)).toHaveCount(0);
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
}

test.afterAll(async () => {
  if (!process.env.E2E_KEEP) await cleanupE2E(RUN);
});

test("pin an album on the travel map and open it from there", async ({ page }) => {
  await login(page);

  // Create an album and fill in its details.
  await page.goto("/admin/albums");
  await page.getByPlaceholder(/New album title/).fill(ALBUM);
  await page.getByRole("button", { name: "Create album" }).click();
  await expect(page).toHaveURL(/\/admin\/albums\/.+\/edit/);
  await page.getByRole("button", { name: "details" }).click();
  await page.getByPlaceholder("e.g. Kyoto, Japan").fill("Testville, Nowhere");
  await page.locator('input[type="date"]').first().fill("2001-05-03");
  await page.locator('input[type="date"]').nth(1).fill("2001-05-09");

  // Drop the pin by clicking the map: Kyoto-ish, then check the coordinates it shows.
  await expect(page.getByText("No pin: this album isn't on the Travel map.")).toBeVisible();
  const map = page.getByRole("img", { name: "World map: click to place the pin" });
  await expect(map.locator("path").first()).toBeAttached(); // land has loaded
  const box = (await map.boundingBox())!;
  await page.mouse.click(box.x + box.width * 0.844, box.y + box.height * 0.264);
  await expect(page.getByText(/° N, .*° E/)).toBeVisible();

  await page.getByLabel("Published").check();
  await waitForAutosave(page);

  // Listed on the Albums page by default; untick it to keep the trip only on Travel.
  await page.goto("/albums");
  await expect(page.getByRole("heading", { level: 3, name: ALBUM })).toBeVisible();
  await page.goBack();
  await page.getByLabel("On Albums page").uncheck();
  await waitForAutosave(page);
  await page.goto("/albums");
  await expect(page.getByRole("heading", { name: "Albums", level: 1 })).toBeVisible();
  await expect(page.getByRole("heading", { level: 3, name: ALBUM })).toHaveCount(0);
  await page.goto("/");
  await expect(page.getByText(ALBUM)).toHaveCount(0); // nor on the home page or in the footer

  // Public travel page: the pin's card shows on hover, and the pin opens the album.
  const errors: string[] = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/travel");
  await expect(page.getByRole("heading", { name: "Travel" })).toBeVisible();
  const pin = page.getByRole("link", { name: new RegExp(`^${ALBUM}, Testville, Nowhere`) });
  await expect(pin).toBeVisible();
  await pin.hover();
  const card = page.getByRole("tooltip");
  await expect(card).toContainText(ALBUM);
  await expect(card).toContainText("Testville, Nowhere");
  await expect(card).toContainText("May 3 – 9, 2001");

  // The trips list below the map has it too.
  await expect(page.getByRole("heading", { name: "Trips" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 3, name: ALBUM })).toBeVisible();

  // Ctrl + scroll over the pin zooms in around it; the pin stays under the pointer and clickable.
  const before = (await pin.boundingBox())!;
  await page.keyboard.down("Control");
  await page.mouse.wheel(0, -400);
  await page.keyboard.up("Control");
  await expect(page.getByRole("button", { name: "Show the whole world" })).toBeEnabled();
  const after = (await pin.boundingBox())!;
  expect(Math.abs(after.x - before.x)).toBeLessThan(6);
  expect(Math.abs(after.y - before.y)).toBeLessThan(6);
  await page.screenshot({ path: "test-results/travel-zoomed.png" });

  // Back to the whole world, then open the album from its pin.
  await page.getByRole("button", { name: "Show the whole world" }).click();
  await expect(page.getByRole("button", { name: "Show the whole world" })).toBeDisabled();
  await page.screenshot({ path: "test-results/travel-world.png" });
  await pin.click();
  await expect(page).toHaveURL(/\/albums\/e2e-trip-/);
  expect(errors).toEqual([]);
});

test("on a phone, the first tap on a pin shows its card and the second opens the album", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const phone = await ctx.newPage();
  await phone.goto("/travel");
  const pin = phone.getByRole("link", { name: new RegExp(`^${ALBUM}, Testville, Nowhere`) });
  await pin.tap();
  await expect(phone).toHaveURL(/\/travel$/);
  await expect(phone.getByRole("link", { name: /Open album/ })).toBeVisible();
  await phone.screenshot({ path: "test-results/travel-phone.png" });
  await pin.tap();
  await expect(phone).toHaveURL(/\/albums\/e2e-trip-/);
  await ctx.close();
});
