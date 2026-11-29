/**
 * Full happy-path smoke test: login → upload → processing → album in every layout →
 * publish → public pages → PDF export. Creates its own photos/album (named e2e-… / E2E …)
 * and deletes them afterwards, so it's safe to run against your dev database.
 *
 *   E2E_ADMIN_EMAIL=… E2E_ADMIN_PASSWORD=… npm run e2e
 */
import { DeleteObjectsCommand, ListObjectsV2Command, S3Client } from "@aws-sdk/client-s3";
import { PrismaClient } from "@prisma/client";
import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { PDFDocument } from "pdf-lib";
import sharp from "sharp";

try { process.loadEnvFile(".env"); } catch { /* env may come from the shell instead */ }

const EMAIL = process.env.E2E_ADMIN_EMAIL ?? process.env.ADMIN_EMAIL ?? "";
const PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? "";
const RUN = Date.now().toString(36);
const ALBUM_TITLE = `E2E Trip ${RUN}`;
const OUT = path.join("test-results", "e2e-files");

test.describe.configure({ mode: "serial" });
test.skip(!PASSWORD, "Set E2E_ADMIN_PASSWORD (and E2E_ADMIN_EMAIL) to run the smoke test");

/** Random-noise images, so every run has unique files (no duplicate detection). */
async function makeFixtures() {
  fs.mkdirSync(OUT, { recursive: true });
  const specs = [
    { name: "e2e-1.jpg", w: 2400, h: 1600, date: "2024:07:15 09:00:00" },
    { name: "e2e-2.jpg", w: 1600, h: 2400, date: "2024:07:15 18:30:00" },
    { name: "e2e-3.jpg", w: 2000, h: 2000, date: "2024:07:16 10:00:00" },
    { name: "e2e-4.jpg", w: 3000, h: 1500, date: "2024:07:17 12:00:00" },
    { name: "e2e-5.png", w: 1200, h: 800, date: null }, // no EXIF → falls back to the file date
  ];
  const files: string[] = [];
  for (const s of specs) {
    let img = sharp({ create: { width: s.w, height: s.h, channels: 3, background: "#000", noise: { type: "gaussian", mean: 128, sigma: 40 } } });
    if (s.date) {
      img = img.withExif({ IFD0: { Make: "FUJIFILM", Model: "X-T5" }, IFD2: { DateTimeOriginal: s.date, FNumber: "28/10", ExposureTime: "1/250", ISOSpeedRatings: "200" } });
      img = img.jpeg({ quality: 80 });
    } else {
      img = img.png();
    }
    const file = path.join(OUT, `${RUN}-${s.name}`);
    await img.toFile(file);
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

async function waitSaved(page: Page) {
  await expect(page.getByText("Saved", { exact: true })).toBeVisible({ timeout: 20_000 });
}

test.afterAll(async () => {
  // Remove everything this run created, from the database and storage (E2E_KEEP=1 to inspect).
  if (process.env.E2E_KEEP) return;
  const db = new PrismaClient();
  try {
    const photos = await db.photo.findMany({ where: { originalFilename: { startsWith: `${RUN}-e2e-` } }, select: { id: true, originalKey: true } });
    const albums = await db.album.findMany({ where: { title: ALBUM_TITLE }, select: { id: true } });
    const s3 = new S3Client({
      endpoint: process.env.S3_ENDPOINT, region: process.env.S3_REGION ?? "us-east-1",
      forcePathStyle: process.env.S3_FORCE_PATH_STYLE === "true",
      credentials: { accessKeyId: process.env.S3_ACCESS_KEY_ID!, secretAccessKey: process.env.S3_SECRET_ACCESS_KEY! },
    });
    const keys = photos.map((p) => p.originalKey);
    for (const prefix of [...photos.map((p) => `variants/${p.id}/`), ...albums.map((a) => `exports/${a.id}/`)]) {
      const list = await s3.send(new ListObjectsV2Command({ Bucket: process.env.S3_BUCKET, Prefix: prefix }));
      keys.push(...(list.Contents ?? []).map((o) => o.Key!));
    }
    if (keys.length) {
      await s3.send(new DeleteObjectsCommand({ Bucket: process.env.S3_BUCKET, Delete: { Objects: keys.map((Key) => ({ Key })) } }));
    }
    await db.album.deleteMany({ where: { id: { in: albums.map((a) => a.id) } } });
    await db.photo.deleteMany({ where: { id: { in: photos.map((p) => p.id) } } });
  } finally {
    await db.$disconnect();
  }
});

test("admin pages require login", async ({ page, request }) => {
  await page.goto("/admin/library");
  await expect(page).toHaveURL(/\/admin\/login/);
  expect((await request.post("/api/uploads/presign", { data: {} })).status()).toBe(401);
});

test("upload, organize, build an album, publish and export", async ({ page, browser }) => {
  const files = await makeFixtures();
  await login(page);

  // --- Upload -------------------------------------------------------------------------
  await page.goto("/admin/upload");
  await page.locator('input[type="file"]').setInputFiles(files);
  await expect(page.getByText(`${files.length} uploaded`)).toBeVisible({ timeout: 60_000 });

  // --- Library: processed and grouped by capture date ----------------------------------
  await page.goto("/admin/library?year=2024");
  await expect(page.getByText(/^Processing/)).toHaveCount(0, { timeout: 90_000 });
  await expect(page.getByText("July 2024 · 4")).toBeVisible();
  await expect(page.locator("img[src*='/variants/']")).toHaveCount(4);

  // The PNG had no EXIF, so it's under the file's date with a "file date" badge.
  await page.goto("/admin/library");
  await expect(page.getByText("file date").first()).toBeAttached();

  // Fix its date by hand from the photo page.
  await page.locator(`a[href^="/admin/photos/"]`).filter({ has: page.locator(`img[alt="${RUN}-e2e-5.png"]`) }).click();
  await page.getByLabel(/Date taken/).fill("2024-07-16T12:00");
  await page.getByLabel("Title").fill("Harbour at noon");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await expect(page.getByText("date from set by hand")).toBeVisible();

  // --- Album ---------------------------------------------------------------------------
  await page.goto("/admin/albums");
  await page.getByPlaceholder(/New album title/).fill(ALBUM_TITLE);
  await page.getByRole("button", { name: "Create album" }).click();
  await expect(page).toHaveURL(/\/admin\/albums\/.+\/edit/);

  // Pick the trip's photos by date range.
  await page.getByRole("button", { name: "Add photos" }).first().click();
  const picker = page.getByRole("dialog", { name: "Add photos" });
  await picker.getByLabel("From").fill("2024-07-15");
  await picker.getByLabel("To").fill("2024-07-17");
  await expect(picker.getByRole("button", { name: "Select all (5)" })).toBeVisible();
  await picker.getByRole("button", { name: "Select all (5)" }).click();
  await picker.getByRole("button", { name: "Add 5 photos" }).click();
  await waitSaved(page);

  // Every layout shows the photos in the preview.
  for (const layout of ["Justified rows", "Masonry", "Slideshow", "Full bleed", "Custom grid", "Story"]) {
    await page.getByRole("button", { name: new RegExp(`^${layout}`) }).click();
    await page.getByRole("button", { name: "preview" }).click();
    await expect(page.locator("main img[src*='/variants/']").first()).toBeVisible();
    await page.getByRole("button", { name: "arrange" }).click();
    if (layout === "Custom grid") await expect(page.locator(".react-grid-item")).toHaveCount(5);
  }

  // Story: automatic day markers + a heading.
  await page.getByRole("button", { name: "Insert day markers" }).click();
  await expect(page.locator('input[value="Day 1"]')).toBeVisible();
  await expect(page.locator('input[value="Day 3"]')).toBeVisible();
  await page.getByRole("button", { name: "Insert block here" }).first().click();
  await page.getByRole("button", { name: "Heading", exact: true }).click();
  await page.getByPlaceholder("Heading").first().fill("Three days by the sea");

  // Details + publish.
  await page.getByRole("button", { name: "details" }).click();
  await page.getByRole("button", { name: "Use photo dates" }).click();
  await page.getByLabel("Location").fill("Test Coast");
  await page.getByLabel("Published").check();
  await waitSaved(page);
  const viewHref = await page.getByRole("link", { name: "View" }).getAttribute("href");
  expect(viewHref).toMatch(/^\/albums\/e2e-trip-/);

  // --- Public pages, logged out ---------------------------------------------------------
  const visitor = await browser.newContext();
  const pub = await visitor.newPage();
  await pub.goto(viewHref!);
  await expect(pub.getByRole("heading", { name: ALBUM_TITLE })).toBeVisible();
  await expect(pub.getByText("Three days by the sea")).toBeVisible();
  await expect(pub.getByText("Day 1", { exact: true })).toBeVisible();
  await expect(pub.getByText(/July 15 – 17, 2024/)).toBeVisible();
  // Photos were added oldest first, so the story runs Day 1 → Day 3.
  const story = await pub.locator("article").innerText();
  expect(story.indexOf("DAY 1")).toBeLessThan(story.indexOf("DAY 3"));
  await pub.locator("article a[href^='/photo/']").first().click();
  await expect(pub.locator(".yarl__container")).toBeVisible(); // lightbox
  await pub.keyboard.press("Escape");

  await pub.goto("/albums");
  await expect(pub.getByText(ALBUM_TITLE)).toBeVisible();
  await pub.goto("/timeline?year=2024");
  await expect(pub.getByText("July 2024")).toBeVisible();
  // GPS never reaches public HTML.
  expect(await pub.content()).not.toMatch(/"lat"|"lng"/);
  await visitor.close();

  // --- PDF export -----------------------------------------------------------------------
  await page.getByRole("button", { name: "Export PDF" }).click();
  const dialog = page.getByRole("dialog", { name: "Export PDF" });
  await dialog.getByLabel("Paper size").selectOption("SQUARE_8");
  await dialog.getByLabel("Add 3 mm bleed").check();
  await dialog.getByLabel(/Photo notes/).check();
  await dialog.getByRole("button", { name: "Create PDF" }).click();
  const download = dialog.getByRole("link", { name: "Download" }).first();
  await expect(download).toBeVisible({ timeout: 150_000 });

  const res = await page.request.get((await download.getAttribute("href"))!);
  expect(res.ok()).toBe(true);
  const bytes = await res.body();
  expect(bytes.subarray(0, 4).toString()).toBe("%PDF");
  fs.writeFileSync(path.join(OUT, `${RUN}-album.pdf`), bytes);

  const pdf = await PDFDocument.load(bytes);
  // Cover + story pages + notes page.
  expect(pdf.getPageCount()).toBeGreaterThanOrEqual(3);
  const mm = (pt: number) => (pt * 25.4) / 72;
  expect(mm(pdf.getPage(0).getTrimBox().width)).toBeCloseTo(203.2, 0);
  expect(mm(pdf.getPage(0).getWidth())).toBeCloseTo(209.2, 0); // 8" + 2 × 3 mm bleed
});
