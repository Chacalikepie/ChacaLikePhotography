import { z } from "zod";
import { PAGE_GUIDES } from "@/lib/albums/types";
import { pageSize } from "@/lib/print/pages";

export const exportOptionsSchema = z.object({
  pageSize: z.enum(PAGE_GUIDES).default("A4"),
  orientation: z.enum(["portrait", "landscape"]).default("portrait"),
  marginMm: z.number().min(0).max(40).default(12),
  bleedMm: z.number().min(0).max(5).default(0),
  cropMarks: z.boolean().default(false),
  cover: z.boolean().default(true),
  details: z.boolean().default(false), // closing page listing each photo's caption, date and camera
  quality: z.enum(["web", "print"]).default("web"), // print = full-resolution originals
  part: z.enum(["all", "cover", "interior"]).default("all"), // Story books: cover and interior as separate files
});

export type ExportOptions = z.infer<typeof exportOptionsSchema>;

const SLUG_MM = 10; // extra paper around the bleed where crop marks are drawn
export const CROP_MARK = { offsetMm: 3, lengthMm: 6 }; // gap from the trim corner, line length

/**
 * Where everything sits on the PDF page, in mm.
 *
 *   ┌ page ─────────────────────────────┐
 *   │ slug (crop marks)                 │
 *   │  ┌ bleed ──────────────────────┐  │
 *   │  │  ┌ trim (final cut) ─────┐  │  │
 *   │  │  │  margin → content     │  │  │
 *
 * With a 0 margin the content runs into the bleed, so edge-to-edge photos print without
 * white slivers after trimming.
 */
export function printGeometry(o: ExportOptions) {
  const trim = pageSize(o.pageSize, o.orientation);
  const slug = o.cropMarks ? SLUG_MM : 0;
  const bleed = o.bleedMm;
  const outer = slug + bleed;

  const page = { widthMm: trim.widthMm + 2 * outer, heightMm: trim.heightMm + 2 * outer };
  const edgeToEdge = o.marginMm === 0;
  const pageMarginMm = edgeToEdge ? slug : outer + o.marginMm;
  const content = edgeToEdge
    ? { widthMm: trim.widthMm + 2 * bleed, heightMm: trim.heightMm + 2 * bleed }
    : { widthMm: trim.widthMm - 2 * o.marginMm, heightMm: trim.heightMm - 2 * o.marginMm };

  return {
    page,
    pageMarginMm,
    content,
    trimBox: { x: outer, y: outer, widthMm: trim.widthMm, heightMm: trim.heightMm },
    bleedBox: { x: slug, y: slug, widthMm: trim.widthMm + 2 * bleed, heightMm: trim.heightMm + 2 * bleed },
  };
}

export type PrintGeometry = ReturnType<typeof printGeometry>;
