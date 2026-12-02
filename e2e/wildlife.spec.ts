/**
 * Wildlife field guide: set a species on photos in the library, write about it and pick its
 * plate in the admin, then check the public Wildlife pages. Uses a species added by name
 * (named e2e-…), so it doesn't depend on iNaturalist, and deletes everything afterwards.
 *
 *   E2E_ADMIN_EMAIL=… E2E_ADMIN_PASSWORD=… npm run e2e
 */
import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { cleanupE2E } from "./cleanup";

try { process.loadEnvFile(".env"); } catch { /* env may come from the shell instead */ }

const EMAIL = process.env.E2E_ADMIN_EMAIL ?? process.env.ADMIN_EMAIL ?? "";
const PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? "";
const RUN = Date.now().toString(36);
const SPECIES = `e2e-${RUN} Heron`;
const SLUG = `e2e-${RUN}-heron`;
const BLURB = "Stood perfectly still in the shallows for ten minutes.";
const OUT = path.join("test-results", "e2e-files");

test.describe.configure({ mode: "serial" });
test.skip(!PASSWORD, "Set E2E_ADMIN_PASSWORD (and E2E_ADMIN_EMAIL) to run the wildlife test");

async function makeFixtures() {
  fs.mkdirSync(OUT, { recursive: true });
  const files: string[] = [];
  for (const [i, date] of ["2001:08:03 07:00:00", "2001:08:04 07:30:00"].entries()) {
    const file = path.join(OUT, `${RUN}-e2e-bird-${i + 1}.jpg`);
    await sharp({ create: { width: 1800, height: 1200, channels: 3, background: "#000", noise: { type: "gaussian", mean: 128, sigma: 40 } } })
      .withExif({ IFD0: { Make: "Canon", Model: "EOS R7" }, IFD2: { DateTimeOriginal: date } })
      .jpeg({ quality: 80 })
      .toFile(file);
    files.push(file);
  }
  return files;
}

async function login(page: Page) {
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/login/);
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
}

test.afterAll(async () => {
  if (!process.env.E2E_KEEP) await cleanupE2E(RUN);
});

test("species in the library, admin and public field guide", async ({ page, browser }) => {
  const files = await makeFixtures();
  await login(page);

  await page.goto("/admin/upload");
  await page.locator('input[type="file"]').setInputFiles(files);
  await expect(page.getByText(`${files.length} uploaded`)).toBeVisible({ timeout: 60_000 });

  // --- Library: set the species on both photos -------------------------------------------
  await page.goto("/admin/library?year=2001");
  await expect(page.getByText(/^Processing/)).toHaveCount(0, { timeout: 90_000 });
  await page.getByRole("button", { name: "Select", exact: true }).click();
  const august = page.locator("div").filter({ has: page.getByRole("heading", { name: /^August 2001 · / }) }).last();
  for (const f of files) await august.locator(`img[alt="${path.basename(f)}"]`).click();
  await page.getByRole("button", { name: "Species…" }).click();
  await page.getByLabel("Search species").fill(SPECIES);
  await expect(page.getByRole("option", { name: new RegExp(`${SPECIES}.*Add by name only`) })).toBeVisible();
  await page.getByLabel("Search species").press("Enter");
  await expect(page.getByRole("button", { name: `Remove ${SPECIES}` })).toBeVisible();
  await page.getByRole("button", { name: "Add to 2 photos" }).click();
  await expect(page.getByText("Set species on 2 photos")).toBeVisible();

  await page.goto(`/admin/library?species=${SLUG}`);
  await expect(page.getByText(`2 photos of ${SPECIES}`)).toBeVisible();

  // --- Admin species page: write-up and plate ----------------------------------------------
  await page.goto("/admin/wildlife");
  await page.getByRole("link", { name: new RegExp(SPECIES) }).click();
  await page.getByLabel("Scientific name").fill("Ardea testii");
  await page.getByLabel(/About it/).fill(BLURB);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await expect(page.getByText("Plate (newest)")).toBeVisible();
  await page.getByRole("button", { name: `${RUN}-e2e-bird-1.jpg` }).click(); // the older photo
  await expect(page.getByText("Plate", { exact: true })).toBeVisible();

  // --- Public pages ----------------------------------------------------------------------
  const pub = await browser.newPage();
  await pub.goto("/wildlife");
  await expect(pub.getByRole("link", { name: "Wildlife", exact: true })).toHaveAttribute("aria-current", "page");
  const card = pub.getByRole("link", { name: new RegExp(SPECIES) });
  await expect(card).toContainText("Ardea testii");
  await expect(card).toContainText("2 photos");
  await pub.getByRole("link", { name: "A–Z" }).click();
  await expect(pub).toHaveURL(/sort=az/);
  await pub.getByRole("link", { name: new RegExp(SPECIES) }).click();

  await expect(pub).toHaveURL(new RegExp(`/wildlife/${SLUG}$`));
  await expect(pub.getByRole("heading", { level: 1, name: SPECIES })).toBeVisible();
  await expect(pub.getByText(BLURB)).toBeVisible();
  await expect(pub.getByText("2 photos", { exact: true })).toBeVisible();

  // The photo page links back to the species.
  // (Clicking a gallery photo opens the lightbox, so go to its page directly.)
  await pub.goto((await pub.locator("a[href^='/photo/']").first().getAttribute("href"))!);
  await pub.getByRole("link", { name: new RegExp(`${SPECIES}.*→`) }).click();
  await expect(pub).toHaveURL(new RegExp(`/wildlife/${SLUG}$`));

  // --- Hidden photos aren't counted; with no photos left the species page is gone --------
  await page.goto(`/admin/library?species=${SLUG}`);
  await page.getByRole("button", { name: "Select", exact: true }).click();
  await page.locator(`img[alt="${RUN}-e2e-bird-2.jpg"]`).click();
  await page.getByRole("button", { name: "Hide", exact: true }).click();
  await expect(page.getByText("Hidden from the public site")).toBeVisible();
  await pub.goto(`/wildlife/${SLUG}`);
  await expect(pub.getByText("1 photo", { exact: true })).toBeVisible();

  await page.locator(`img[alt="${RUN}-e2e-bird-1.jpg"]`).click(); // now both are selected
  await page.locator("select").filter({ hasText: "Remove species…" }).selectOption({ label: SPECIES });
  await expect(page.getByText(`0 photos of ${SPECIES}`)).toBeVisible(); // the filtered list empties
  expect((await pub.goto(`/wildlife/${SLUG}`))?.status()).toBe(404);
  await pub.goto("/wildlife");
  await expect(pub.getByRole("link", { name: new RegExp(SPECIES) })).toHaveCount(0);

  // It had a write-up, so the species itself is kept (for when it gets photos again).
  await page.goto("/admin/wildlife");
  await expect(page.getByRole("link", { name: new RegExp(SPECIES) })).toContainText("0 photos");
});
