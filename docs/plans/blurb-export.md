# Plan: export Story books as print-ready PDFs for Blurb

Status: **not started — waiting on decisions** (below). Written 2026-12-20.

## Why

Blurb's "PDF to Book" takes an interior PDF and a cover PDF uploaded directly, with no Blurb editor. The aim is to export a Story album as two files that pass Blurb's checks without fixing anything by hand.

## What already exists

- `ExportDialog` has **What to export: Whole book / Interior (no cover) / Cover only** for Story albums (added 2026-12-20, not yet committed at the time of writing). The cover is the book's first Cover page. See `bookPartPages` / `storyPart` in `src/lib/albums/book.ts`.
- Export options (`src/lib/export/options.ts`): paper size, margin, 3 mm bleed, crop marks, image quality. TrimBox/BleedBox are written by `finishPdf` in `src/lib/export/pdf.ts`.
- Story pages are designed at **3:2** (`LANDSCAPE_12X8`). Layouts are percentage-based (`BookPage.tsx`), so other page shapes reflow rather than distort; photos set to "cover" crop differently.

## Blurb's requirements (from blurb.com, 2026-12-20)

| | Requirement | Our export today |
|---|---|---|
| Sizes | No 3:2 size. Standard Landscape "10×8" trims to **9.5 × 8 in**; Large Landscape "13×11" trims to **12.5 × 10.63 in** (both ≈ 1.19:1). | Only 12 × 8 matches Story pages |
| Bleed | **0.125 in (3.175 mm)**; Blurb trims top, bottom and outside edge, not the gutter. Gutter bleed unconfirmed. | 3 mm on all sides |
| Safe area | Key content ≥ 0.25 in inside trim; ImageWrap cover ≥ 1 in from edges | Margin setting only |
| Cover | **One single-page PDF: back cover + spine + front cover** | Front cover page only |
| Spine | Width depends on page count and paper; from Blurb's calculator | — |
| Marks | No crop/registration marks (Blurb adds them) | Optional crop marks (leave off) |
| Format | **PDF/X-3:2002** | Plain RGB PDF from Chromium |
| Colour | CMYK stated; text 100% K, no spot colours. (PDF/X-3 allows ICC-tagged RGB.) | sRGB |
| Images | ≥ 300 dpi | "Print" quality uses originals |
| Pages | **Min 20** for photo books, **even total**; starts with a single page, then spreads, ends with a single page | No checks |
| Other | Fonts embedded, no password, ≤ 2 GB | OK |

Exact PDF page sizes, cover dimensions and the spine table only show in Blurb's [specification calculator](https://www.blurb.com/make/pdf_to_book/booksize_calculator) in a browser.

## Decisions needed

1. **Book size:** Standard Landscape (9.5 × 8 in) or Large Landscape (12.5 × 10.63 in)? Or another printer that offers 3:2 (12 × 8)?
2. **Cover type:** ImageWrap hardcover, linen hardcover with dust jacket, or softcover? This decides the cover's wrap allowance and layout.
3. **Paper:** affects spine width and page-count limits (e.g. some papers max 80 or 240 pages; layflat max 110).
4. **Page shape:** should Story books get a per-album page shape (3:2, Blurb 10×8, Blurb 13×11) so the editor shows what will print? Or keep 3:2 and accept reflow at export?
5. **Back cover content:** photo, plain colour, or text (title, short blurb)? Should the spine show the title?
6. **PDF/X-3:** OK to require Ghostscript installed on the main PC (exports only run there)?

## To collect from the calculator

For the chosen size, cover and paper, plus a sample page count (e.g. 40):

- interior PDF page size (with bleed), and whether bleed applies at the gutter
- cover PDF width × height
- spine width, and how it changes with page count
- wrap and bleed amounts on the cover

## Work, in order

1. **Page shape setting** for Story albums. The editor, preview and public site use the album's aspect instead of a fixed 3:2. Touches `BookPage`, `previewSize`, `PAGE_GRID` assumptions and page templates.
2. **Blurb export preset:** Blurb page sizes in `PAGE_SIZES`, 0.125 in bleed, crop marks off, page-count checks (min 20, even), and a warning when pages need adding.
3. **Wraparound cover export:** replaces "Cover only" for Blurb. A back-cover page template, a spine-width field in the dialog (copied from the calculator), wrap allowance by cover type, one wide PDF page with correct TrimBox/BleedBox.
4. **PDF/X-3 conversion:** run Ghostscript after `finishPdf` with an sRGB output intent (or a CMYK profile if Blurb insists), then check the result in Acrobat's preflight.
5. Order one proof copy before anything bigger.

## Sources

- [Blurb PDF to Book](https://www.blurb.com/pdf-to-book)
- [Blurb book dimensions](https://www.blurb.com/book-dimensions)
- [Blurb specification calculator](https://www.blurb.com/make/pdf_to_book/booksize_calculator)
