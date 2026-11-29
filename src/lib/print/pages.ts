// Print page sizes, shared by the PDF export and the custom-grid editor's page guides.
import type { PageSizeKey } from "@/lib/albums/types";

export const PAGE_SIZES: Record<PageSizeKey, { label: string; widthMm: number; heightMm: number; fixed?: boolean }> = {
  A4: { label: "A4 (210 × 297 mm)", widthMm: 210, heightMm: 297 },
  LETTER: { label: "US Letter (8.5 × 11 in)", widthMm: 215.9, heightMm: 279.4 },
  SQUARE_8: { label: '8 × 8" photobook', widthMm: 203.2, heightMm: 203.2 },
  SQUARE_12: { label: '12 × 12" photobook', widthMm: 304.8, heightMm: 304.8 },
  // Matches Story's 3:2 book pages. Always landscape.
  LANDSCAPE_12X8: { label: '12 × 8" landscape photobook', widthMm: 304.8, heightMm: 203.2, fixed: true },
  A3: { label: "A3 (297 × 420 mm)", widthMm: 297, heightMm: 420 },
};

export type Orientation = "portrait" | "landscape";

/** Size of the trimmed page (excluding bleed), oriented. Square and fixed sizes ignore orientation. */
export function pageSize(key: PageSizeKey, orientation: Orientation) {
  const { widthMm, heightMm, fixed } = PAGE_SIZES[key];
  const landscape = orientation === "landscape" && !fixed;
  return landscape ? { widthMm: heightMm, heightMm: widthMm } : { widthMm, heightMm };
}

/** The area inside the margins, where content goes. */
export function contentBox(key: PageSizeKey, orientation: Orientation, marginMm: number) {
  const { widthMm, heightMm } = pageSize(key, orientation);
  return { widthMm: widthMm - 2 * marginMm, heightMm: heightMm - 2 * marginMm };
}

/**
 * How many square grid rows fit on one page for a grid with `cols` columns and `gapPx` gaps.
 * Cells are square, so the row count follows from the content box's aspect ratio.
 */
export function gridRowsPerPage(box: { widthMm: number; heightMm: number }, cols: number, gapPx: number): number {
  const gapMm = gapPx * 0.2646; // CSS px → mm
  const cell = (box.widthMm - (cols - 1) * gapMm) / cols;
  return Math.max(1, Math.floor((box.heightMm + gapMm) / (cell + gapMm)));
}
