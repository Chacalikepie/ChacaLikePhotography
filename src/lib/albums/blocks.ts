// Pure helpers for editing an album's block list (no DB, no React), so they're unit tested.
import type { AlbumBlock, BlockData, BlockType } from "./types";

export const DEFAULT_GRID_COLUMNS = 12;

export function newId(): string {
  return globalThis.crypto.randomUUID();
}

export function makeBlock(type: BlockType, init: Partial<AlbumBlock> & { data?: BlockData } = {}): AlbumBlock {
  return { id: newId(), type, photoId: null, data: {}, gridX: null, gridY: null, gridW: null, gridH: null, ...init };
}

/** Photo ids in display order, including those inside photo groups. */
export function photoIdsInOrder(blocks: AlbumBlock[]): string[] {
  const ids: string[] = [];
  for (const b of blocks) {
    if (b.type === "PHOTO" && b.photoId) ids.push(b.photoId);
    if (b.type === "PHOTO_GROUP") ids.push(...(b.data.photoIds ?? []));
  }
  return ids;
}

/** Append photos that aren't in the album yet as PHOTO blocks, placed at the bottom of the grid. */
export function addPhotoBlocks(blocks: AlbumBlock[], photoIds: string[], cols = DEFAULT_GRID_COLUMNS): AlbumBlock[] {
  const existing = new Set(photoIdsInOrder(blocks));
  const fresh = [...new Set(photoIds)].filter((id) => !existing.has(id));
  if (!fresh.length) return blocks;

  const w = Math.max(1, Math.floor(cols / 3));
  const h = w;
  const startY = gridBottom(blocks);
  const added = fresh.map((photoId, i) =>
    makeBlock("PHOTO", {
      photoId,
      gridX: (i % 3) * w,
      gridY: startY + Math.floor(i / 3) * h,
      gridW: w,
      gridH: h,
    }),
  );
  return [...blocks, ...added];
}

export function gridBottom(blocks: AlbumBlock[]): number {
  return blocks.reduce((max, b) => (b.gridY != null && b.gridH != null ? Math.max(max, b.gridY + b.gridH) : max), 0);
}

/** Block types that can sit on the custom grid. */
export const GRID_BLOCK_TYPES: BlockType[] = ["PHOTO", "TEXT", "HEADING"];

/** Give grid-able blocks without a position one, stacked below everything already placed. */
export function ensureGridPlacement(blocks: AlbumBlock[], cols = DEFAULT_GRID_COLUMNS): AlbumBlock[] {
  let y = gridBottom(blocks);
  let x = 0;
  const w = Math.max(1, Math.floor(cols / 3));
  return blocks.map((b) => {
    if (!GRID_BLOCK_TYPES.includes(b.type) || (b.gridX != null && b.gridY != null && b.gridW && b.gridH)) return b;
    const isText = b.type !== "PHOTO";
    const bw = isText ? cols : w;
    const bh = isText ? (b.type === "HEADING" ? 1 : 2) : w;
    if (x + bw > cols) { x = 0; y += w; }
    const placed = { ...b, gridX: x, gridY: y, gridW: bw, gridH: bh };
    x += bw;
    if (x >= cols) { x = 0; y += bh; }
    return placed;
  });
}

/**
 * Move one item among the blocks that match `pick`, leaving every other block in place.
 * Used when a preset layout reorders photos without disturbing story text around them.
 */
export function reorderSubset(
  blocks: AlbumBlock[],
  pick: (b: AlbumBlock) => boolean,
  fromId: string,
  toId: string,
): AlbumBlock[] {
  const slots: number[] = [];
  blocks.forEach((b, i) => pick(b) && slots.push(i));
  const subset = slots.map((i) => blocks[i]);
  const from = subset.findIndex((b) => b.id === fromId);
  const to = subset.findIndex((b) => b.id === toId);
  if (from < 0 || to < 0 || from === to) return blocks;

  const moved = [...subset];
  const [item] = moved.splice(from, 1);
  moved.splice(to, 0, item);

  const out = [...blocks];
  slots.forEach((slot, i) => (out[slot] = moved[i]));
  return out;
}

export function removePhotoFromBlocks(blocks: AlbumBlock[], photoId: string): AlbumBlock[] {
  return removePhotosFromBlocks(blocks, [photoId]);
}

/** Take several photos out of the album: their blocks, groups and Story page slots. */
export function removePhotosFromBlocks(blocks: AlbumBlock[], photoIds: Iterable<string>): AlbumBlock[] {
  const gone = new Set(photoIds);
  if (!gone.size) return blocks;
  const keep = (id: string | null | undefined) => !id || !gone.has(id);
  return blocks
    .map((b) => {
      if (b.type === "PHOTO_GROUP") {
        return { ...b, data: { ...b.data, photoIds: (b.data.photoIds ?? []).filter(keep) } };
      }
      if (b.type === "PAGE") {
        return {
          ...b,
          data: {
            ...b.data,
            photoIds: b.data.photoIds?.filter(keep),
            cells: b.data.cells?.filter((c) => keep(c.photoId)),
          },
        };
      }
      return b;
    })
    .filter((b) => !(b.type === "PHOTO" && !keep(b.photoId)))
    .filter((b) => !(b.type === "PHOTO_GROUP" && !(b.data.photoIds ?? []).length));
}

/** Every photo the album refers to: its photos plus any placed on Story pages. */
export function allPhotoIds(blocks: AlbumBlock[]): string[] {
  const ids = new Set(photoIdsInOrder(blocks));
  for (const b of blocks) {
    if (b.type !== "PAGE") continue;
    b.data.photoIds?.forEach((id) => ids.add(id));
    b.data.cells?.forEach((c) => c.photoId && ids.add(c.photoId));
  }
  return [...ids];
}

/** Split grid blocks into printable pages of `rowsPerPage` rows; y is made page-relative. */
export function paginateGrid(blocks: AlbumBlock[], rowsPerPage: number): AlbumBlock[][] {
  const placed = blocks.filter((b) => b.gridY != null && b.gridH != null);
  if (!placed.length || rowsPerPage < 1) return [];
  const pageCount = Math.ceil(gridBottom(placed) / rowsPerPage);
  const pages: AlbumBlock[][] = Array.from({ length: pageCount }, () => []);
  for (const b of placed) {
    const page = Math.floor(b.gridY! / rowsPerPage);
    const y = b.gridY! - page * rowsPerPage;
    pages[page].push({ ...b, gridY: y, gridH: Math.min(b.gridH!, rowsPerPage - y) });
  }
  return pages.filter((p) => p.length);
}

export function slugify(title: string): string {
  return (
    title
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80) || "album"
  );
}
