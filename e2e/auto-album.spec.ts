/**
 * Albums that auto-add photos by tag: setting the rule adds photos that already have the tag,
 * tagging more photos later adds them too, and a photo taken out stays out when it's re-saved.
 * Creates its own photos, tag and album (e2e-… / E2E Trip …) and deletes them afterwards.
 *
 *   E2E_ADMIN_EMAIL=… E2E_ADMIN_PASSWORD=… pnpm e2e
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
const TAG = `e2e-${RUN}-birds`;
const ALBUM = `E2E Trip ${RUN}`;
const OUT = path.join("test-results", "e2e-files");
const file = (i: number) => `${RUN}-e2e-auto-${i}.jpg`;

test.describe.configure({ mode: "serial" });
test.skip(!PASSWORD, "Set E2E_ADMIN_PASSWORD (and E2E_ADMIN_EMAIL) to run the auto-album test");

async function login(page: Page) {
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/login/);
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
}

/** Select these photos in the library (year 2001) and tag them. */
async function tagInLibrary(page: Page, names: string[]) {
  await page.goto("/admin/library?year=2001");
  await page.getByRole("button", { name: "Select", exact: true }).click();
  for (const n of names) await page.locator(`img[alt="${n}"]`).click();
  await page.getByRole("button", { name: "Tag…" }).click();
  await page.getByLabel("Add a tag").fill(TAG);
  await page.getByLabel("Add a tag").press("Enter");
  await page.getByRole("button", { name: `Add to ${names.length} photo${names.length === 1 ? "" : "s"}` }).click();
  await expect(page.getByText(`Tagged ${names.length} photo`)).toBeVisible();
}

test.afterAll(async () => {
  if (!process.env.E2E_KEEP) await cleanupE2E(RUN);
});

test("an album auto-adds photos by tag", async ({ page }) => {
  fs.mkdirSync(OUT, { recursive: true });
  const files: string[] = [];
  for (const i of [1, 2]) {
    const f = path.join(OUT, file(i));
    await sharp({ create: { width: 1500, height: 1000, channels: 3, background: "#000", noise: { type: "gaussian", mean: 128, sigma: 40 } } })
      .withExif({ IFD0: { Make: "Canon", Model: "EOS R7" }, IFD2: { DateTimeOriginal: `2001:09:0${i} 08:00:00` } })
      .jpeg({ quality: 80 })
      .toFile(f);
    files.push(f);
  }
  await login(page);
  await page.goto("/admin/upload");
  await page.locator('input[type="file"]').setInputFiles(files);
  await expect(page.getByText("2 uploaded")).toBeVisible({ timeout: 60_000 });
  await page.goto("/admin/library?year=2001");
  await expect(page.getByText(/^Processing/)).toHaveCount(0, { timeout: 90_000 });

  // Photo 1 is tagged before the album exists.
  await tagInLibrary(page, [file(1)]);

  // The album: setting the rule adds photo 1 straight away.
  await page.goto("/admin/albums");
  await page.getByPlaceholder(/New album title/).fill(ALBUM);
  await page.getByRole("button", { name: "Create album" }).click();
  await expect(page).toHaveURL(/\/admin\/albums\/.+\/edit/);
  const editorUrl = page.url();
  await page.getByRole("button", { name: "details" }).click();
  await page.getByLabel("Add a tag").fill(TAG);
  await page.getByLabel("Add a tag").press("Enter");
  await expect(page.getByText("Added 1 photo with this tag.")).toBeVisible();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible({ timeout: 20_000 });

  // Photo 2 is tagged later, from the library: it joins the album on its own.
  await tagInLibrary(page, [file(2)]);
  await page.goto(editorUrl);
  await page.getByRole("button", { name: "preview" }).click();
  await expect(page.locator(`main img[alt][src*='/variants/']`)).toHaveCount(2);

  // The rule is remembered.
  await page.getByRole("button", { name: "details" }).click();
  await expect(page.getByRole("button", { name: `Remove tag ${TAG}` })).toBeVisible();

  // Take photo 2 out, then re-save it on its photo page: it stays out (it wasn't newly tagged).
  await page.getByRole("button", { name: "arrange" }).click();
  await page.getByTitle("Remove from album").last().click(); // photos are oldest first, so the last is photo 2
  // "Saved" is still showing from the last save until the change registers: wait for it to go
  // unsaved first, or the page could be left before the removal is saved.
  await expect(page.getByText("Unsaved changes", { exact: true })).toBeVisible();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible({ timeout: 20_000 });
  await page.goto("/admin/library?year=2001");
  await page.locator(`a[href^="/admin/photos/"]`).filter({ has: page.locator(`img[alt="${file(2)}"]`) }).click();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page).toHaveURL(/\/admin\/library/);
  await page.goto(editorUrl);
  await page.getByRole("button", { name: "preview" }).click();
  await expect(page.locator(`main img[alt][src*='/variants/']`)).toHaveCount(1);
});
