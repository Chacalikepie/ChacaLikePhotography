/**
 * The About page and social links: edit them in the admin, see them on /about and in the
 * footer. These are site-wide settings, so the test saves whatever is there first and puts it
 * back afterwards.
 *
 *   E2E_ADMIN_EMAIL=… E2E_ADMIN_PASSWORD=… pnpm e2e -- about
 */
import { expect, test, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

try { process.loadEnvFile(".env"); } catch { /* env may come from the shell instead */ }

const EMAIL = process.env.E2E_ADMIN_EMAIL ?? process.env.ADMIN_EMAIL ?? "";
const PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? "";
const RUN = Date.now().toString(36);
const KEYS = ["about.heading", "about.text", "about.photoId", "about.gearHidden", "site.socials"];

test.describe.configure({ mode: "serial" });
test.skip(!PASSWORD, "Set E2E_ADMIN_PASSWORD (and E2E_ADMIN_EMAIL) to run the About test");

const db = new PrismaClient();
let saved: { key: string; value: string }[] = [];

test.beforeAll(async () => {
  saved = await db.siteSetting.findMany({ where: { key: { in: KEYS } }, select: { key: true, value: true } });
});

test.afterAll(async () => {
  await db.siteSetting.deleteMany({ where: { key: { in: KEYS } } });
  if (saved.length) await db.siteSetting.createMany({ data: saved });
  await db.$disconnect();
});

async function login(page: Page) {
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/login/);
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
}

test("edit the About page and social links", async ({ page }) => {
  await login(page);
  await page.goto("/admin/about");

  // Title and bio.
  await page.getByPlaceholder("e.g. Hi, I'm Chris").fill(`Hi, I'm E2E ${RUN}`);
  await page.getByPlaceholder(/Who you are/).fill("I photograph **birds** and trips.");
  await page.getByRole("button", { name: "Save text" }).click();
  await expect(page.getByRole("button", { name: "Save text" })).toBeDisabled();

  // Portrait: the first photo in the picker.
  await page.getByRole("button", { name: /Choose photo|Change photo/ }).click();
  const dialog = page.getByRole("dialog", { name: "Choose a photo" });
  await dialog.locator("button:has(img)").first().click();
  await dialog.getByRole("button", { name: "Use this photo" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("button", { name: "Change photo" })).toBeVisible();

  // Social links: a bad link is refused, good ones save.
  const links = page.locator("form", { has: page.getByRole("button", { name: "Save links" }) });
  // Start empty. (Removing shifts the rest up, so keep taking the first until none are left.)
  const remove = links.getByRole("button", { name: "Remove link" });
  while ((await remove.count()) > 0) await remove.first().click();
  await page.getByRole("button", { name: "+ Add link" }).click();
  await links.getByLabel("Site").last().selectOption("instagram");
  await links.getByLabel("Instagram link").fill("instagram.com/nope");
  await page.getByRole("button", { name: "Save links" }).click();
  await expect(page.getByText("Instagram: use a full link starting with https://")).toBeVisible();
  await links.getByLabel("Instagram link").fill(`https://instagram.com/e2e${RUN}`);
  await page.getByRole("button", { name: "+ Add link" }).click();
  await links.getByLabel("Site").last().selectOption("ebird");
  await links.getByLabel("eBird link").fill("https://ebird.org/profile/e2e");
  await page.getByRole("button", { name: "Save links" }).click();
  await expect(links.getByText("Saved")).toBeVisible();

  // The public page.
  await page.goto("/about");
  await expect(page.getByRole("heading", { level: 1, name: `Hi, I'm E2E ${RUN}` })).toBeVisible();
  await expect(page.locator("strong", { hasText: "birds" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Instagram" }).first()).toHaveAttribute("href", `https://instagram.com/e2e${RUN}`);
  await expect(page.getByRole("heading", { name: "By the numbers" })).toBeVisible();
  await page.screenshot({ path: "test-results/about.png", fullPage: true });

  // Footer icons on another page, in the saved order.
  await page.goto("/albums");
  const footer = page.locator("footer");
  await expect(footer.getByRole("link", { name: "Instagram" })).toHaveAttribute("href", `https://instagram.com/e2e${RUN}`);
  await expect(footer.getByRole("link", { name: "eBird" })).toBeVisible();
  await expect(page.getByRole("link", { name: "About" })).toBeVisible(); // in the site nav
});
