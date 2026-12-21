/**
 * Full happy-path smoke test: login → upload → processing → album in every layout →
 * publish → public pages → PDF export. Creates its own photos/album (named e2e-… / E2E …)
 * and deletes them afterwards, so it's safe to run against your dev database.
 *
 *   E2E_ADMIN_EMAIL=… E2E_ADMIN_PASSWORD=… pnpm e2e
 */
import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { PDFDocument } from "pdf-lib";
import sharp from "sharp";
import { cleanupE2E } from "./cleanup";

try { process.loadEnvFile(".env"); } catch { /* env may come from the shell instead */ }

const EMAIL = process.env.E2E_ADMIN_EMAIL ?? process.env.ADMIN_EMAIL ?? "";
const PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? "";
const RUN = Date.now().toString(36);
const ALBUM_TITLE = `E2E Trip ${RUN}`;
const BEACH_TAG = `e2e-${RUN}-beach`;
const HARBOUR_TAG = `e2e-${RUN}-harbour`;
const OUT = path.join("test-results", "e2e-files");

test.describe.configure({ mode: "serial" });
test.skip(!PASSWORD, "Set E2E_ADMIN_PASSWORD (and E2E_ADMIN_EMAIL) to run the smoke test");

/** Random-noise images, so every run has unique files (no duplicate detection). */
async function makeFixtures() {
  fs.mkdirSync(OUT, { recursive: true });
  const specs = [
    { name: "e2e-1.jpg", w: 2400, h: 1600, date: "2001:07:15 09:00:00" },
    { name: "e2e-2.jpg", w: 1600, h: 2400, date: "2001:07:15 18:30:00" },
    { name: "e2e-3.jpg", w: 2000, h: 2000, date: "2001:07:16 10:00:00" },
    { name: "e2e-4.jpg", w: 3000, h: 1500, date: "2001:07:17 12:00:00" },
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
  if (!process.env.E2E_KEEP) await cleanupE2E(RUN);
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
  await page.goto("/admin/library?year=2001");
  await expect(page.getByText(/^Processing/)).toHaveCount(0, { timeout: 90_000 });
  await expect(page.getByText("July 2001 · 4")).toBeVisible();
  await expect(page.locator("img[src*='/variants/']")).toHaveCount(4);

  // Tag the whole month in one go, then filter the library by that tag.
  await page.getByRole("button", { name: "Select", exact: true }).click();
  await page.getByRole("button", { name: "Select month" }).click();
  await page.getByRole("button", { name: "Tag…" }).click();
  await page.getByLabel("Add a tag").fill(BEACH_TAG);
  await page.getByLabel("Add a tag").press("Enter");
  await page.getByRole("button", { name: "Add to 4 photos" }).click();
  await expect(page.getByText("Tagged 4 photos")).toBeVisible();
  // Star them too: only favorites show outside albums (Favorites, tag pages).
  await page.getByRole("button", { name: "★ Favourite" }).click();
  await expect(page.getByText("Marked as favourites")).toBeVisible();
  await page.getByRole("button", { name: "Done" }).click();
  const tagNav = page.getByRole("navigation", { name: "Filter by tag" });
  await tagNav.getByRole("link", { name: new RegExp(`^${BEACH_TAG}`) }).click();
  await expect(page.getByText(`4 photos tagged ${BEACH_TAG}`)).toBeVisible();
  // Excluding the tag instead leaves those photos out (all four of 2001's are tagged).
  await tagNav.getByRole("link", { name: `Exclude ${BEACH_TAG}` }).click();
  await expect(page.getByText(`, not ${BEACH_TAG}`)).toBeVisible();
  await expect(page.locator(`img[alt^="${RUN}-e2e-"]`)).toHaveCount(0);

  // The PNG had no EXIF, so it's under the file's date with a "file date" badge.
  await page.goto("/admin/library");
  await expect(page.getByText("file date").first()).toBeAttached();

  // Fix its date by hand from the photo page.
  await page.locator(`a[href^="/admin/photos/"]`).filter({ has: page.locator(`img[alt="${RUN}-e2e-5.png"]`) }).click();
  await page.getByLabel(/Date taken/).fill("2001-07-16T12:00");
  await page.getByLabel("Title").fill("Harbour at noon");
  await page.getByLabel("Add a tag").fill(HARBOUR_TAG);
  await page.getByLabel("Add a tag").press("Enter");
  await expect(page.getByRole("button", { name: `Remove tag ${HARBOUR_TAG}` })).toBeVisible();
  await page.getByLabel("Favourite", { exact: true }).check();
  await page.getByRole("button", { name: "Save" }).click();
  // Saving goes back to the library; open the photo again to check what was saved.
  await expect(page).toHaveURL(/\/admin\/library$/);
  await page.locator(`a[href^="/admin/photos/"]`).filter({ has: page.locator(`img[alt="${RUN}-e2e-5.png"]`) }).click();
  await expect(page.getByText("date from set by hand")).toBeVisible();
  await expect(page.getByRole("button", { name: `Remove tag ${HARBOUR_TAG}` })).toBeVisible(); // tag was saved

  // --- Album ---------------------------------------------------------------------------
  await page.goto("/admin/albums");
  await page.getByPlaceholder(/New album title/).fill(ALBUM_TITLE);
  await page.getByRole("button", { name: "Create album" }).click();
  await expect(page).toHaveURL(/\/admin\/albums\/.+\/edit/);

  // Pick the trip's photos by date range.
  await page.getByRole("button", { name: "Add photos" }).first().click();
  const picker = page.getByRole("dialog", { name: "Add photos" });
  await picker.getByLabel("From").fill("2001-07-15");
  await picker.getByLabel("To").fill("2001-07-17");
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

  // Story is a book: pages are generated by day (cover, then a story page per day + the rest).
  // (Test photos are dated July 2001 so they never mix with real photos in the library.)
  // Days: Jul 15 (2 photos), Jul 16 (2, incl. the PNG we re-dated), Jul 17 (1) → 1 + 2 + 2 + 1 pages.
  const thumbs = page.getByRole("button", { name: /^Page \d+:/ });
  await expect(thumbs).toHaveCount(6);
  await expect(page.getByRole("button", { name: "Page 1: Cover" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Page 2: Story" })).toBeVisible();

  // Write the first day's story.
  await page.getByRole("button", { name: "Page 2: Story" }).click();
  await expect(page.getByPlaceholder("e.g. Day 2")).toHaveValue("Day 1");
  await page.getByPlaceholder("Heading (optional)").fill("Three days by the sea");
  await page.getByPlaceholder(/Tell the story/).fill("We arrived at dawn.\n\nThe water was cold.");
  // Drag the page's photo all the way right and down: it shows its left or top edge (whichever
  // way the photo overflows its frame).
  const movable = page.locator("[aria-label^='Reposition']").first();
  await movable.scrollIntoViewIfNeeded();
  const box = (await movable.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 2000, box.y + box.height / 2 + 2000, { steps: 5 });
  await page.mouse.up();
  await expect(movable.locator("img")).toHaveCSS("object-position", /^(0% 50%|50% 0%)$/);
  expect(await page.evaluate(() => getSelection()?.toString())).toBe(""); // dragging didn't select text
  // Double-click centres it again; arrow keys nudge it.
  await movable.dblclick();
  await expect(movable.locator("img")).toHaveCSS("object-position", "50% 50%");
  await movable.press("ArrowLeft");
  await movable.press("ArrowLeft");
  await expect(movable.locator("img")).toHaveCSS("object-position", "46% 50%");

  // Turn page 3 into a custom grid page, then add a closing text page.
  await page.getByRole("button", { name: /^Page 3:/ }).click();
  await page.getByRole("radio", { name: "Custom grid" }).click();
  await expect(page.locator(".react-grid-item")).toHaveCount(1);
  await page.getByRole("button", { name: "Page 6: Story" }).click();
  await page.getByRole("button", { name: "+ Add page" }).click();
  await page.getByRole("button", { name: /^Text Heading and text only/ }).click();
  await expect(thumbs).toHaveCount(7);
  await page.getByPlaceholder("Heading (optional)").fill("The end");

  // Insert a page between pages 1 and 2, then remove it again.
  await page.getByRole("button", { name: "Insert page before page 2" }).click();
  await page.getByRole("button", { name: /^Text Heading and text only/ }).click();
  await expect(thumbs).toHaveCount(8);
  await expect(thumbs.nth(1)).toHaveAccessibleName("Page 2: Text");
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("button", { name: "Delete page" }).click();
  await expect(thumbs).toHaveCount(7);

  // Details + publish.
  await page.getByRole("button", { name: "details" }).click();
  await page.getByRole("button", { name: "Use photo dates" }).click();
  await page.getByLabel("Location").fill("Test Coast");
  await page.getByLabel("Published").check();
  await waitSaved(page);
  const viewHref = await page.getByRole("link", { name: "View" }).getAttribute("href");
  expect(viewHref).toMatch(/^\/albums\/e2e-trip-/);
  const editorUrl = page.url();

  // --- Public pages, logged out ---------------------------------------------------------
  const visitor = await browser.newContext();
  const pub = await visitor.newPage();
  await pub.goto(viewHref!);
  await expect(pub.getByRole("heading", { name: ALBUM_TITLE })).toBeVisible(); // cover page
  await expect(pub.getByText(/July 15 – 17, 2001/)).toBeVisible();
  await expect(pub.getByText("1 / 7")).toBeVisible(); // page counter
  // Pages fill the window. Scrolling into the book lines up the cover and hides the site
  // header; after that, scrolling moves one page at a time.
  const header = pub.locator("header[data-site-header]");
  await expect(header).toBeInViewport();
  await pub.keyboard.press("PageDown");
  await expect(pub.locator("html")).toHaveAttribute("data-book-immersive", "");
  await expect(header).not.toBeInViewport();
  const cover = await pub.locator("section[aria-label='Page 1 of 7']").boundingBox();
  const viewport = pub.viewportSize()!;
  expect(cover).toMatchObject({ x: 0, y: 0, width: viewport.width, height: viewport.height });
  await pub.keyboard.press("PageDown");
  await expect(pub.getByText("2 / 7")).toBeVisible();
  await expect(pub.getByRole("heading", { name: "Three days by the sea" })).toBeInViewport();
  await expect(pub.getByText("The water was cold.")).toBeVisible();
  // The photo keeps the crop position chosen in the editor.
  await expect(pub.locator("section[aria-label='Page 2 of 7'] img").first()).toHaveCSS("object-position", "46% 50%");
  await pub.getByRole("button", { name: "Next page" }).click();
  await expect(pub.getByText("3 / 7")).toBeVisible();
  // Pages run in order, Day 1 → Day 3.
  const book = await pub.locator("main").innerText();
  expect(book.indexOf("DAY 1")).toBeLessThan(book.indexOf("DAY 3"));
  await pub.getByRole("button", { name: /^View / }).first().click();
  await expect(pub.locator(".yarl__container")).toBeVisible(); // lightbox
  await pub.keyboard.press("Escape");

  // Public tag page: only this run's beach photos, and their tag links back to it.
  await pub.goto(`/tags/${BEACH_TAG}`);
  await expect(pub.getByRole("heading", { name: new RegExp(`#${BEACH_TAG}`) })).toContainText("4 photos");
  const firstPhoto = await pub.locator("a[href^='/photo/']").first().getAttribute("href");
  await pub.goto(firstPhoto!);
  await expect(pub.getByRole("link", { name: `#${BEACH_TAG}` })).toBeVisible();
  await pub.goto("/favorites");
  await expect(pub.getByLabel("Tag", { exact: true }).locator(`option[value="${BEACH_TAG}"]`)).toHaveCount(1);

  // Home: full-screen random photo, albums below.
  await pub.goto("/");
  await expect(pub.locator("main section picture img")).toBeVisible();
  const heroBox = await pub.locator("main section").first().boundingBox();
  expect(heroBox!.height).toBeGreaterThanOrEqual((pub.viewportSize()!.height) - 1); // fills the screen
  // Clicking the hero shows the whole photo with its details (date and time always present).
  await pub.getByRole("button", { name: /^View photo/ }).click();
  await expect(pub.locator(".yarl__container")).toBeVisible();
  await expect(pub.locator(".yarl__slide_description").first()).toContainText(/\d{4} at \d{1,2}:\d{2}/);
  // Download saves the large web version as a file (not the original, not a new tab).
  const [download] = await Promise.all([pub.waitForEvent("download"), pub.getByRole("button", { name: "Download" }).click()]);
  expect(download.suggestedFilename()).toMatch(/\.webp$/);
  await pub.keyboard.press("Escape");
  await expect(pub.locator(".yarl__container")).toHaveCount(0);
  await expect(pub.getByRole("heading", { name: "Albums" })).toBeAttached();
  // In the page itself: the footer's album list links to it too.
  await expect(pub.getByRole("main").getByRole("link", { name: new RegExp(ALBUM_TITLE) })).toBeAttached();

  // Favorites page (was Photos): filterable, masonry by default.
  await pub.getByRole("navigation", { name: "Site" }).getByRole("link", { name: "Favorites" }).click();
  await expect(pub).toHaveURL(/\/favorites$/);
  await pub.getByLabel("Tag", { exact: true }).selectOption(BEACH_TAG); // exact: "Instagram" contains "tag"
  await expect(pub).toHaveURL(new RegExp(`tag=${BEACH_TAG}`));
  await expect(pub.getByText("4 photos", { exact: true })).toBeVisible();
  await expect(pub.locator("main a[href^='/photo/'] img")).toHaveCount(4);
  await expect(pub.getByRole("button", { name: "masonry" })).toHaveAttribute("aria-pressed", "true");
  await pub.getByRole("button", { name: "rows" }).click();
  await expect(pub).toHaveURL(/view=rows/);
  await expect(pub.locator("main a[href^='/photo/'] img")).toHaveCount(4);
  // The old address still works.
  await pub.goto("/photos");
  await expect(pub).toHaveURL(/\/favorites$/);

  // Put a beach photo on the home page from the admin: it shows in the home page's Highlights.
  await page.goto(`/admin/library?tag=${BEACH_TAG}`);
  const favHref = await page.locator("a[href^='/admin/photos/']").first().getAttribute("href");
  const favId = favHref!.split("?")[0].split("/").pop()!;
  await page.getByRole("button", { name: "Select", exact: true }).click();
  await page.locator("button.aspect-square").first().click();
  await page.getByRole("button", { name: "⌂ Home" }).click();
  await expect(page.getByText("Added to the home page")).toBeVisible();
  await pub.goto("/");
  const highlights = pub.locator("section#highlights");
  await expect(highlights.getByRole("heading", { name: "Highlights" })).toBeVisible();
  await expect(highlights.locator(`a[href='/photo/${favId}']`)).toBeVisible();
  // Highlights come before the albums, and the page snaps section to section.
  const favTop = (await highlights.boundingBox())!.y;
  const albumsTop = (await pub.locator("section#albums").boundingBox())!.y;
  expect(favTop).toBeLessThan(albumsTop);
  await expect(pub.getByRole("link", { name: "Scroll to highlights" })).toHaveAttribute("href", "#highlights");
  expect(await pub.evaluate(() => document.documentElement.style.scrollSnapType)).toBe("y mandatory");

  // A tag that's only on hidden photos disappears from the public site.
  expect((await pub.goto(`/tags/${HARBOUR_TAG}`))?.status()).toBe(200);
  await page.goto(`/admin/library?tag=${HARBOUR_TAG}`);
  await page.locator("a[href^='/admin/photos/']").first().click();
  await page.getByLabel("Show on public site").uncheck();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page).toHaveURL((url) => url.pathname === "/admin/library" && url.searchParams.get("tag") === HARBOUR_TAG); // back where it came from
  expect((await pub.goto(`/tags/${HARBOUR_TAG}`))?.status()).toBe(404);
  await pub.goto("/favorites");
  await expect(pub.getByLabel("Tag", { exact: true }).locator(`option[value="${HARBOUR_TAG}"]`)).toHaveCount(0);
  await page.goto(editorUrl);

  await pub.goto("/albums");
  await expect(pub.getByRole("main").getByText(ALBUM_TITLE)).toBeVisible(); // the footer lists it too
  // The old Timeline address goes to Favorites, keeping the year.
  await pub.goto("/timeline?year=2001");
  await expect(pub).toHaveURL(/\/favorites\?year=2001$/);
  await expect(pub.locator("main a[href^='/photo/'] img").first()).toBeVisible();
  // GPS never reaches public HTML.
  expect(await pub.content()).not.toMatch(/"lat"|"lng"/);

  // Lock the album with a password.
  await page.getByRole("button", { name: "Password", exact: true }).click();
  await page.getByLabel("Album password").fill("seaside");
  await page.getByRole("button", { name: "Lock album" }).click();
  await expect(page.getByRole("button", { name: "🔒 Password on" })).toBeVisible();
  // A new visitor gets a password prompt, and nothing of the album's photos.
  const stranger = await (await browser.newContext()).newPage();
  await stranger.goto(viewHref!);
  await expect(stranger.getByText("This album is private.")).toBeVisible();
  expect(await stranger.content()).not.toContain(favId);
  // On the Albums page it has a lock and no cover photo.
  await stranger.goto("/albums");
  const lockedCard = stranger.getByRole("main").getByRole("link", { name: new RegExp(ALBUM_TITLE) });
  await expect(lockedCard).toContainText("(password protected)");
  await expect(lockedCard.locator("img")).toHaveCount(0);
  // Its photos are gone from everywhere else, though they're favorites and on the home page.
  expect((await stranger.goto(`/photo/${favId}`))?.status()).toBe(404);
  expect((await stranger.goto(`/tags/${BEACH_TAG}`))?.status()).toBe(404);
  await stranger.goto(`/favorites?tag=${BEACH_TAG}`);
  await expect(stranger.getByText("No favorites match these filters.")).toBeVisible();
  await stranger.goto("/");
  await expect(stranger.locator(`a[href='/photo/${favId}']`)).toHaveCount(0);
  // The wrong password is refused; the right one opens the album (and remembers it).
  await stranger.goto(viewHref!);
  await stranger.getByLabel("Password").fill("wrong");
  await stranger.getByRole("button", { name: "View album" }).click();
  await expect(stranger.getByText("That password isn't right.")).toBeVisible();
  await stranger.getByLabel("Password").fill("seaside");
  await stranger.getByRole("button", { name: "View album" }).click();
  await expect(stranger.getByText("1 / 7")).toBeVisible();
  await stranger.reload();
  await expect(stranger.getByText("1 / 7")).toBeVisible();
  // Changing the password shuts out everyone who used the old one.
  await page.getByRole("button", { name: "🔒 Password on" }).click();
  await page.getByLabel("Album password").fill("harbour");
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page.getByLabel("Album password")).toHaveCount(0);
  await stranger.reload();
  await expect(stranger.getByText("This album is private.")).toBeVisible();
  await stranger.context().close();
  await visitor.close();

  // --- PDF export -----------------------------------------------------------------------
  await page.getByRole("button", { name: "Export PDF" }).click();
  const dialog = page.getByRole("dialog", { name: "Export PDF" });
  // Story defaults to the 12 × 8" landscape book size, edge to edge.
  await expect(dialog.getByLabel("Paper size")).toHaveValue("LANDSCAPE_12X8");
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
  // 7 book pages + the photo notes page.
  expect(pdf.getPageCount()).toBe(8);
  const mm = (pt: number) => (pt * 25.4) / 72;
  expect(mm(pdf.getPage(0).getTrimBox().width)).toBeCloseTo(304.8, 0);
  expect(mm(pdf.getPage(0).getTrimBox().height)).toBeCloseTo(203.2, 0);
  expect(mm(pdf.getPage(0).getWidth())).toBeCloseTo(310.8, 0); // 12" + 2 × 3 mm bleed
});
