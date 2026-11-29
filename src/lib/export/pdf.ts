import { PDFDocument, rgb } from "pdf-lib";
import { CROP_MARK, type PrintGeometry } from "./options";

const PT_PER_MM = 72 / 25.4;

/**
 * Load a URL in headless Chromium and print it to PDF using the page's own @page size.
 * Waits for `window.__PRINT_READY__` (set by the print route once images and map tiles
 * have loaded), falling back to printing anyway after `readyTimeoutMs`.
 */
export async function renderUrlToPdf(url: string, opts: { readyTimeoutMs?: number } = {}): Promise<Buffer> {
  const { chromium } = await import("playwright");
  const browser = await chromium.launch({ args: ["--disable-dev-shm-usage"] });
  try {
    const context = await browser.newContext({ deviceScaleFactor: 2 });
    const page = await context.newPage();
    await page.emulateMedia({ media: "print", colorScheme: "light" });
    await page.goto(url, { waitUntil: "networkidle", timeout: 120_000 });
    await page
      .waitForFunction(() => (window as unknown as { __PRINT_READY__?: boolean }).__PRINT_READY__ === true, null, {
        timeout: opts.readyTimeoutMs ?? 90_000,
      })
      .catch(() => console.warn("[export] print page never signalled ready; printing anyway"));
    const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
    return Buffer.from(pdf);
  } finally {
    await browser.close();
  }
}

/**
 * Add print-shop metadata: TrimBox/BleedBox on every page, plus crop marks when asked.
 * PDF coordinates start bottom-left; the geometry is symmetric so x/y offsets carry over.
 */
export async function finishPdf(input: Buffer, g: PrintGeometry, opts: { cropMarks: boolean; title: string }): Promise<Buffer> {
  const doc = await PDFDocument.load(input);
  doc.setTitle(opts.title);
  doc.setCreator("ChacaLikesPhotography");
  const pt = (mm: number) => mm * PT_PER_MM;

  for (const page of doc.getPages()) {
    const { trimBox: t, bleedBox: b } = g;
    page.setTrimBox(pt(t.x), pt(t.y), pt(t.widthMm), pt(t.heightMm));
    page.setBleedBox(pt(b.x), pt(b.y), pt(b.widthMm), pt(b.heightMm));
    if (!opts.cropMarks) continue;

    const left = pt(t.x), right = pt(t.x + t.widthMm), bottom = pt(t.y), top = pt(t.y + t.heightMm);
    const gap = pt(Math.max(CROP_MARK.offsetMm, t.x - b.x)); // marks start at or beyond the bleed edge
    const len = pt(CROP_MARK.lengthMm);
    const line = (x1: number, y1: number, x2: number, y2: number) =>
      page.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness: 0.25, color: rgb(0, 0, 0) });

    for (const [x, sx] of [[left, -1], [right, 1]] as const) {
      for (const [y, sy] of [[bottom, -1], [top, 1]] as const) {
        line(x + sx * gap, y, x + sx * (gap + len), y); // horizontal mark
        line(x, y + sy * gap, x, y + sy * (gap + len)); // vertical mark
      }
    }
  }
  return Buffer.from(await doc.save());
}
