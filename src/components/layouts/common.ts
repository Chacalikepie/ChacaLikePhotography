import { photoIdsInOrder } from "@/lib/albums/blocks";
import type { AlbumBlock, LayoutOptions, PhotoMap } from "@/lib/albums/types";
import type { PublicPhoto } from "@/lib/photos/types";

export type PrintBox = { widthMm: number; heightMm: number };

export type LayoutProps = {
  blocks: AlbumBlock[];
  photos: PhotoMap;
  options: LayoutOptions;
  /** Set when rendering for PDF export: the printable area of one page. */
  print?: PrintBox;
};

/**
 * CSS height for a block that fills one printed page. A hair under the exact height,
 * so rounding never spills it onto an extra blank page.
 */
export const pageHeight = (box: PrintBox) => `${(box.heightMm - 0.3).toFixed(2)}mm`;

/** Photos in album order, skipping any that are hidden or missing. */
export function orderedPhotos(blocks: AlbumBlock[], photos: PhotoMap): PublicPhoto[] {
  return photoIdsInOrder(blocks)
    .map((id) => photos[id])
    .filter((p): p is PublicPhoto => !!p);
}

/** Album-specific captions keyed by photo id (from PHOTO blocks). */
export function blockCaptions(blocks: AlbumBlock[]): Record<string, string | undefined> {
  const out: Record<string, string | undefined> = {};
  for (const b of blocks) if (b.type === "PHOTO" && b.photoId && b.data.caption) out[b.photoId] = b.data.caption;
  return out;
}
