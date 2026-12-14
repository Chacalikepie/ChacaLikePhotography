/**
 * Journal: add a category, write a post with photos in the admin (autosave, live preview),
 * publish it, read it on the public Journal, then unpublish and delete it. Everything it makes
 * is named e2e-… and deleted afterwards.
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
const CATEGORY = `e2e-${RUN} Notes`;
const TITLE = `e2e-${RUN} Marsh morning`;
const SLUG = `e2e-${RUN}-marsh-morning`;
const SUMMARY = "Three herons and a lot of fog.";
const OUT = path.join("test-results", "e2e-files");
const DATES = ["2001:10:02 07:00:00", "2001:10:03 07:30:00", "2001:10:04 08:00:00"];

test.describe.configure({ mode: "serial" });
test.skip(!PASSWORD, "Set E2E_ADMIN_PASSWORD (and E2E_ADMIN_EMAIL) to run the journal test");

async function makeFixtures() {
  fs.mkdirSync(OUT, { recursive: true });
  const files: string[] = [];
  for (const [i, date] of DATES.entries()) {
    const file = path.join(OUT, `${RUN}-e2e-journal-${i + 1}.jpg`);
    const [w, h] = i === 1 ? [1200, 1600] : [1800, 1200]; // one portrait, for the row
    await sharp({ create: { width: w, height: h, channels: 3, background: "#000", noise: { type: "gaussian", mean: 128, sigma: 40 } } })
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

/** In the open photo picker, show only photos taken between these days. */
async function pickerDates(page: Page, from: string, to: string) {
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("From").fill(from);
  await dialog.getByLabel("To").fill(to);
  return dialog;
}

// The new post's id, so it's deleted even if the test fails before it gets its e2e-… title.
let postId: string | null = null;

test.afterAll(async () => {
  if (process.env.E2E_KEEP) return;
  if (postId) {
    const { PrismaClient } = await import("@prisma/client");
    const db = new PrismaClient();
    await db.post.deleteMany({ where: { id: postId } }).finally(() => db.$disconnect());
  }
  await cleanupE2E(RUN);
});

test("write, publish and read a Journal post", async ({ page, browser }) => {
  const files = await makeFixtures();
  await login(page);

  await page.goto("/admin/upload");
  await page.locator('input[type="file"]').setInputFiles(files);
  await expect(page.getByText(`${files.length} uploaded`)).toBeVisible({ timeout: 60_000 });
  await page.goto("/admin/library?year=2001");
  await expect(page.getByText(/^Processing/)).toHaveCount(0, { timeout: 90_000 });

  // --- Categories ----------------------------------------------------------------------
  await page.goto("/admin/journal");
  await page.getByLabel("New category name").fill(CATEGORY);
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByLabel(`Name of ${CATEGORY}`)).toBeVisible();

  // --- Write a post ----------------------------------------------------------------------
  await page.getByRole("button", { name: "New post" }).click();
  await expect(page).toHaveURL(/\/admin\/journal\/[a-z0-9]+$/);
  postId = page.url().split("/").pop()!;
  await page.getByLabel("Title", { exact: true }).fill(TITLE);
  await expect(page.getByLabel("URL", { exact: true })).toHaveValue(SLUG); // follows the title while a draft
  await page.getByLabel("Summary", { exact: true }).fill(SUMMARY);
  await page.getByLabel("Category", { exact: true }).selectOption({ label: CATEGORY });
  await page.getByLabel("Date", { exact: true }).fill("2001-10-05");

  const text = page.getByLabel("Post text");
  await text.fill("Fog all morning, then **sun**.\n\n## Herons");
  await page.getByRole("button", { name: "Photo", exact: true }).click();
  let dialog = await pickerDates(page, "2001-10-02", "2001-10-02");
  await expect(dialog.locator("button img")).toHaveCount(1);
  await dialog.locator("button:has(img)").first().click();
  await dialog.getByRole("button", { name: "Use this photo" }).click();
  await expect(text).toHaveValue(/## Herons\n\n\[\[photo \w+\]\]\n\n$/);

  await text.press("End"); // the cursor is on a new paragraph after the photo
  await text.pressSequentially("Then all three at once.");
  await page.getByRole("button", { name: "Row of photos" }).click();
  dialog = await pickerDates(page, "2001-10-02", "2001-10-04");
  await expect(dialog.locator("button img")).toHaveCount(3);
  await dialog.getByRole("button", { name: /Select all/ }).click();
  await dialog.getByRole("button", { name: "Add 3 photos" }).click();
  await expect(text).toHaveValue(/Then all three at once\.\n\n\[\[row \w+ \w+ \w+\]\]\n\n$/);
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();

  // The live preview shows the heading and every photo.
  await expect(page.getByRole("heading", { name: "Herons" })).toBeVisible();
  await expect(page.getByRole("button", { name: /full screen$/ })).toHaveCount(4);

  // Cover: the third photo.
  await page.getByRole("button", { name: "Choose a photo" }).click();
  dialog = await pickerDates(page, "2001-10-04", "2001-10-04");
  await expect(dialog.locator("button img")).toHaveCount(1);
  await dialog.locator("button:has(img)").first().click();
  await dialog.getByRole("button", { name: "Use this photo" }).click();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await page.screenshot({ path: path.join("test-results", "journal-editor.png"), fullPage: true });

  // Drafts aren't on the site.
  const pub = await browser.newPage();
  expect((await pub.goto(`/journal/${SLUG}`))?.status()).toBe(404);

  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.getByRole("button", { name: "Unpublish", exact: true })).toBeVisible();
  await expect(page.getByText("Published", { exact: true })).toBeVisible();

  // --- Public Journal --------------------------------------------------------------------
  await pub.goto("/journal");
  await expect(pub.getByRole("link", { name: "Journal", exact: true }).first()).toHaveAttribute("aria-current", "page");
  const card = pub.getByRole("link", { name: new RegExp(TITLE) });
  await expect(card).toContainText(CATEGORY);
  await expect(card).toContainText("October 5, 2001");
  await pub.screenshot({ path: path.join("test-results", "journal-index.png"), fullPage: true });
  await card.click();

  await expect(pub).toHaveURL(new RegExp(`/journal/${SLUG}$`));
  await expect(pub.getByRole("heading", { level: 1, name: TITLE })).toBeVisible();
  await expect(pub.getByText(SUMMARY)).toBeVisible();
  await expect(pub.getByRole("heading", { level: 2, name: "Herons" })).toBeVisible();
  await expect(pub.locator("strong", { hasText: "sun" })).toBeVisible();
  await expect(pub.getByRole("button", { name: /full screen$/ })).toHaveCount(4);
  await pub.screenshot({ path: path.join("test-results", "journal-post.png"), fullPage: true });
  await pub.setViewportSize({ width: 390, height: 844 });
  await pub.screenshot({ path: path.join("test-results", "journal-post-phone.png"), fullPage: true });
  await pub.setViewportSize({ width: 1280, height: 720 });
  await pub.getByRole("button", { name: /full screen$/ }).first().click();
  await expect(pub.locator(".yarl__container")).toBeVisible();
  await pub.keyboard.press("Escape");

  // The category filter.
  await pub.goto(`/journal?category=e2e-${RUN}-notes`);
  await expect(pub.getByRole("link", { name: new RegExp(TITLE) })).toBeVisible();

  // --- Hidden photos drop out of the post --------------------------------------------------
  await page.goto("/admin/library?year=2001");
  await page.getByRole("button", { name: "Select", exact: true }).click();
  await page.locator(`img[alt="${RUN}-e2e-journal-2.jpg"]`).click();
  await page.getByRole("button", { name: "Hide", exact: true }).click();
  await expect(page.getByText("Hidden from the public site")).toBeVisible();
  await pub.goto(`/journal/${SLUG}`);
  await expect(pub.getByRole("button", { name: /full screen$/ })).toHaveCount(3);

  // --- Unpublish, then delete -------------------------------------------------------------
  await page.goto("/admin/journal");
  await page.getByRole("link", { name: new RegExp(TITLE) }).click();
  await page.getByRole("button", { name: "Unpublish", exact: true }).click();
  await expect(page.getByRole("button", { name: "Publish", exact: true })).toBeVisible();
  expect((await pub.goto(`/journal/${SLUG}`))?.status()).toBe(404);

  await page.getByRole("button", { name: "Delete post…" }).click();
  await page.getByRole("button", { name: "Delete post", exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/journal$/);
  await expect(page.getByRole("link", { name: new RegExp(TITLE) })).toHaveCount(0);

  await page.getByRole("button", { name: `Delete ${CATEGORY}` }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByLabel(`Name of ${CATEGORY}`)).toHaveCount(0);
});
