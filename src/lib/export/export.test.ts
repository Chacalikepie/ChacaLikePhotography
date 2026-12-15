import { PDFDocument } from "pdf-lib";
import { beforeAll, describe, expect, it } from "vitest";
import { exportOptionsSchema, printGeometry } from "./options";
import { finishPdf, renderUrlToPdf } from "./pdf";
import { createPrintToken, verifyPrintToken } from "./token";

const opts = (o: Partial<ReturnType<typeof exportOptionsSchema.parse>> = {}) => exportOptionsSchema.parse(o);

describe("printGeometry", () => {
  it("plain A4: page = trim, content inside margins", () => {
    const g = printGeometry(opts({ marginMm: 12 }));
    expect(g.page).toEqual({ widthMm: 210, heightMm: 297 });
    expect(g.pageMarginMm).toBe(12);
    expect(g.content).toEqual({ widthMm: 186, heightMm: 273 });
  });

  it("bleed + crop marks grow the page around the trim", () => {
    const g = printGeometry(opts({ pageSize: "SQUARE_8", bleedMm: 3, cropMarks: true, marginMm: 10 }));
    expect(g.page.widthMm).toBeCloseTo(203.2 + 2 * 13);
    expect(g.trimBox.x).toBe(13);
    expect(g.bleedBox.x).toBe(10);
    expect(g.pageMarginMm).toBe(23);
  });

  it("edge-to-edge content runs into the bleed", () => {
    const g = printGeometry(opts({ marginMm: 0, bleedMm: 3 }));
    expect(g.pageMarginMm).toBe(0);
    expect(g.content).toEqual({ widthMm: 216, heightMm: 303 });
  });
});

describe("print token", () => {
  beforeAll(() => { process.env.AUTH_SECRET ??= "test-secret"; });

  it("accepts its own export id only", () => {
    const t = createPrintToken("exp1");
    expect(verifyPrintToken(t, "exp1")).toBe(true);
    expect(verifyPrintToken(t, "exp2")).toBe(false);
    expect(verifyPrintToken(t.slice(0, -2) + "xx", "exp1")).toBe(false);
    expect(verifyPrintToken(undefined, "exp1")).toBe(false);
  });

  it("expires", () => {
    expect(verifyPrintToken(createPrintToken("exp1", -1), "exp1")).toBe(false);
  });
});

// Real Chromium render; needs `pnpm exec playwright install chromium`.
describe("renderUrlToPdf + finishPdf", () => {
  it("prints at the CSS page size and adds trim/bleed boxes", async () => {
    const o = opts({ pageSize: "SQUARE_8", bleedMm: 3, cropMarks: true, marginMm: 10 });
    const g = printGeometry(o);
    const html = `<style>body{margin:0}@page{size:${g.page.widthMm}mm ${g.page.heightMm}mm;margin:${g.pageMarginMm}mm}
      .p{height:${g.content.heightMm}mm;break-after:page;background:#36c}</style>
      <div class="p"></div><div class="p"></div>
      <script>window.__PRINT_READY__=true</script>`;
    const raw = await renderUrlToPdf(`data:text/html,${encodeURIComponent(html)}`, { readyTimeoutMs: 5_000 });
    const pdf = await PDFDocument.load(await finishPdf(raw, g, { cropMarks: true, title: "Test" }));

    expect(pdf.getPageCount()).toBe(2);
    const page = pdf.getPage(0);
    const mm = (pt: number) => (pt * 25.4) / 72;
    expect(mm(page.getWidth())).toBeCloseTo(g.page.widthMm, 0);
    expect(mm(page.getTrimBox().x)).toBeCloseTo(13, 1);
    expect(mm(page.getTrimBox().width)).toBeCloseTo(203.2, 1);
    expect(mm(page.getBleedBox().x)).toBeCloseTo(10, 1);
    expect(pdf.getTitle()).toBe("Test");
  }, 60_000);
});
