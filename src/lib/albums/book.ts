// Story albums are books: an ordered list of PAGE blocks, each with a template.
// Pages reference photos in the album (the PHOTO blocks); they don't own them, so the
// same album can switch between Story and the other layouts without losing anything.
// Pure helpers only (no DB, no React).
import { makeBlock, newId } from "./blocks";
import { PAGE_GRID, PAGE_TEMPLATE_INFO, type AlbumBlock, type BlockData, type PageCell, type PageTemplate } from "./types";

export const isPage = (b: AlbumBlock) => b.type === "PAGE";

export function makePage(template: PageTemplate, data: Omit<BlockData, "template"> = {}): AlbumBlock {
  return makeBlock("PAGE", { data: { template, ...data } });
}

/** Photos used on a page: its photo slots plus any photos placed on its grid. */
export function pagePhotoIds(b: AlbumBlock): string[] {
  if (!isPage(b)) return [];
  const ids = [...(b.data.photoIds ?? [])];
  for (const c of b.data.cells ?? []) if (c.photoId && !ids.includes(c.photoId)) ids.push(c.photoId);
  return ids;
}

/** Remove a photo from a page's slots and grid cells. */
export function removePhotoFromPage(b: AlbumBlock, photoId: string): AlbumBlock {
  if (!isPage(b)) return b;
  return {
    ...b,
    data: {
      ...b.data,
      photoIds: b.data.photoIds?.filter((id) => id !== photoId),
      cells: b.data.cells?.filter((c) => c.photoId !== photoId),
    },
  };
}

// --- Tile arrangements --------------------------------------------------------------------
// Cells on the 12 × 8 page grid for n photos. Used by TILES pages, and as the starting
// arrangement when photos are added to a GRID page.
type Rect = [x: number, y: number, w: number, h: number];
const ARRANGEMENTS: Record<number, Rect[]> = {
  1: [[0, 0, 12, 8]],
  2: [[0, 0, 6, 8], [6, 0, 6, 8]],
  3: [[0, 0, 8, 8], [8, 0, 4, 4], [8, 4, 4, 4]],
  4: [[0, 0, 6, 4], [6, 0, 6, 4], [0, 4, 6, 4], [6, 4, 6, 4]],
  5: [[0, 0, 6, 4], [6, 0, 6, 4], [0, 4, 4, 4], [4, 4, 4, 4], [8, 4, 4, 4]],
  6: [[0, 0, 4, 4], [4, 0, 4, 4], [8, 0, 4, 4], [0, 4, 4, 4], [4, 4, 4, 4], [8, 4, 4, 4]],
  7: [[0, 0, 4, 4], [4, 0, 4, 4], [8, 0, 4, 4], [0, 4, 3, 4], [3, 4, 3, 4], [6, 4, 3, 4], [9, 4, 3, 4]],
  8: [[0, 0, 3, 4], [3, 0, 3, 4], [6, 0, 3, 4], [9, 0, 3, 4], [0, 4, 3, 4], [3, 4, 3, 4], [6, 4, 3, 4], [9, 4, 3, 4]],
};

function arrangement(n: number): Rect[] {
  if (n <= 0) return [];
  if (ARRANGEMENTS[n]) return ARRANGEMENTS[n];
  // 9–12: four columns, three rows of heights 3, 3, 2.
  const heights = [3, 3, 2];
  const tops = [0, 3, 6];
  return Array.from({ length: Math.min(n, 12) }, (_, i) => [(i % 4) * 3, tops[Math.floor(i / 4)], 3, heights[Math.floor(i / 4)]] as Rect);
}

export function defaultCells(photoIds: string[]): PageCell[] {
  return arrangement(photoIds.length).map(([x, y, w, h], i) => ({ id: newId(), photoId: photoIds[i], x, y, w, h }));
}

/**
 * Keep a GRID page's cells in step with its chosen photos: keep cells (and their positions)
 * for photos still chosen, drop the rest, and lay out from scratch if new photos arrived.
 */
export function syncCells(cells: PageCell[] | undefined, photoIds: string[]): PageCell[] {
  const current = cells ?? [];
  const texts = current.filter((c) => !c.photoId);
  const kept = current.filter((c) => c.photoId && photoIds.includes(c.photoId));
  const added = photoIds.filter((id) => !kept.some((c) => c.photoId === id));
  if (!added.length) return [...kept, ...texts];
  return [...defaultCells(photoIds), ...texts];
}

/** Clamp a cell to the page grid. */
export function clampCell(c: PageCell): PageCell {
  const w = Math.max(1, Math.min(PAGE_GRID.cols, c.w));
  const h = Math.max(1, Math.min(PAGE_GRID.rows, c.h));
  return { ...c, w, h, x: Math.max(0, Math.min(PAGE_GRID.cols - w, c.x)), y: Math.max(0, Math.min(PAGE_GRID.rows - h, c.y)) };
}

/** When switching template, keep text and photos; trim photos to what the template shows. */
export function changeTemplate(b: AlbumBlock, template: PageTemplate): AlbumBlock {
  const photoIds = pagePhotoIds(b);
  const max = PAGE_TEMPLATE_INFO[template].maxPhotos;
  const data: BlockData = { ...b.data, template, photoIds: max ? photoIds.slice(0, Math.max(max, 1)) : photoIds };
  if (template === "GRID") data.cells = syncCells(b.data.cells, data.photoIds!.slice(0, max));
  return { ...b, data };
}

// --- Automatic layout --------------------------------------------------------------------

const dayOf = (iso: string) => iso.slice(0, 10);

/**
 * A first draft of a book from photos in order: one story page per day ("Day N", photo +
 * room for text, alternating sides), then the rest of that day's photos as tile pages.
 */
export function autoPages(photoIds: string[], takenAtById: Record<string, string>, opts: { coverPhotoId?: string | null; cover?: boolean } = {}): AlbumBlock[] {
  const pages: AlbumBlock[] = [];
  if (opts.cover !== false) {
    const coverPhoto = opts.coverPhotoId ?? photoIds[0];
    pages.push(makePage("COVER", { photoIds: coverPhoto ? [coverPhoto] : [] }));
  }

  // Group consecutive photos by calendar day (photos without a date join the current day).
  const days: { day: string | null; ids: string[] }[] = [];
  for (const id of photoIds) {
    const day = takenAtById[id] ? dayOf(takenAtById[id]) : null;
    const last = days.at(-1);
    if (last && (day === null || last.day === day)) last.ids.push(id);
    else days.push({ day, ids: [id] });
  }
  const firstDay = days.find((d) => d.day)?.day ?? null;

  let splits = 0;
  for (const { day, ids } of days) {
    const n = day && firstDay ? Math.round((Date.parse(day) - Date.parse(firstDay)) / 86_400_000) + 1 : null;
    pages.push(
      makePage(splits++ % 2 === 0 ? "SPLIT" : "SPLIT_REVERSE", {
        photoIds: [ids[0]],
        label: n ? `Day ${n}` : undefined,
        date: day ?? undefined,
        heading: "",
        text: "",
      }),
    );
    const rest = ids.slice(1);
    while (rest.length) {
      if (rest.length === 1) {
        pages.push(makePage("FULL", { photoIds: rest.splice(0, 1), fit: "cover" }));
      } else {
        const take = rest.length === 5 ? 5 : Math.min(4, rest.length);
        pages.push(makePage("TILES", { photoIds: rest.splice(0, take) }));
      }
    }
  }
  return pages;
}

const LEGACY_STORY_TYPES = new Set(["MAP", "DIVIDER", "DATE_MARKER", "PHOTO_GROUP"]);

/** True if the album has content from the old scrolling Story layout. */
export function hasLegacyStory(blocks: AlbumBlock[]): boolean {
  return blocks.some(
    (b) => LEGACY_STORY_TYPES.has(b.type) || ((b.type === "TEXT" || b.type === "HEADING") && b.gridX == null),
  );
}

/** Turn an old scrolling story (headings, text, day markers, photos, maps) into pages. */
function legacyToPages(blocks: AlbumBlock[], coverPhotoId: string | null, firstPhoto: string | undefined): AlbumBlock[] {
  const pages: AlbumBlock[] = [makePage("COVER", { photoIds: coverPhotoId ?? firstPhoto ? [(coverPhotoId ?? firstPhoto)!] : [] })];
  let pending: { heading?: string; text?: string; label?: string; date?: string } = {};
  let splits = 0;
  const hasPending = () => !!(pending.heading || pending.text || pending.label);
  const flushText = () => {
    if (hasPending()) pages.push(makePage("TEXT", { ...pending }));
    pending = {};
  };

  for (const b of blocks) {
    switch (b.type) {
      case "HEADING":
        if (pending.heading || pending.text) flushText();
        pending.heading = b.data.text;
        break;
      case "TEXT":
        if (b.gridX != null) break; // a custom-grid text box, not story text
        pending.text = [pending.text, b.data.text].filter(Boolean).join("\n\n");
        break;
      case "DATE_MARKER":
        // A heading right before a day marker belongs on the same page.
        if (pending.label || pending.text) flushText();
        pending.label = b.data.label;
        pending.date = b.data.date;
        break;
      case "PHOTO":
        if (!b.photoId) break;
        if (hasPending()) {
          pages.push(makePage(splits++ % 2 === 0 ? "SPLIT" : "SPLIT_REVERSE", { ...pending, photoIds: [b.photoId] }));
          pending = {};
        } else {
          pages.push(makePage("FULL", { photoIds: [b.photoId], fit: "cover", caption: b.data.caption }));
        }
        break;
      case "PHOTO_GROUP":
        flushText();
        pages.push(makePage("TILES", { photoIds: (b.data.photoIds ?? []).slice(0, 8), caption: b.data.caption }));
        break;
      case "MAP":
        pages.push(makePage("MAP", { ...pending, lat: b.data.lat, lng: b.data.lng, zoom: b.data.zoom, markers: b.data.markers, caption: b.data.caption }));
        pending = {};
        break;
    }
  }
  flushText();
  return pages;
}

/**
 * Pages to show for a Story album. Albums made before pages existed (or never opened in the
 * Story editor) get pages generated on the fly, the same way the editor would.
 */
export function bookPages(blocks: AlbumBlock[], takenAtById: Record<string, string>, coverPhotoId: string | null = null): AlbumBlock[] {
  const pages = blocks.filter(isPage);
  if (pages.length) return pages;
  const photoIds = blocks.flatMap((b) => (b.type === "PHOTO" && b.photoId ? [b.photoId] : b.type === "PHOTO_GROUP" ? b.data.photoIds ?? [] : []));
  if (hasLegacyStory(blocks)) return legacyToPages(blocks, coverPhotoId, photoIds[0]);
  return autoPages(photoIds, takenAtById, { coverPhotoId });
}

export type BookPart = "all" | "cover" | "interior";

/**
 * Pages for one part of a book, for printers that want the cover and the interior as
 * separate files. The cover is the first Cover page; the interior is every other page.
 * Returns an empty list if there's nothing to print (e.g. "cover" for a book without one).
 */
export function bookPartPages(pages: AlbumBlock[], part: BookPart): AlbumBlock[] {
  if (part === "all") return pages;
  const cover = pages.find((p) => p.data.template === "COVER");
  if (part === "cover") return cover ? [cover] : [];
  return pages.filter((p) => p !== cover);
}

/**
 * An album's blocks with only one part of the book's pages (photo blocks are kept).
 * Pages are resolved first, so albums that haven't been laid out yet split the same way
 * as their automatic draft.
 */
export function storyPart(
  album: { blocks: AlbumBlock[]; coverPhotoId: string | null },
  photos: Record<string, { takenAt: string }>,
  part: BookPart,
): AlbumBlock[] {
  if (part === "all") return album.blocks;
  const takenAt = Object.fromEntries(Object.entries(photos).map(([id, p]) => [id, p.takenAt]));
  const pages = bookPartPages(bookPages(album.blocks, takenAt, album.coverPhotoId), part);
  return [...album.blocks.filter((b) => !isPage(b)), ...pages];
}

/**
 * Convert an album's blocks for the Story editor: add pages and tidy away the old story-only
 * blocks. Photo groups become plain photos, so every photo stays in the album.
 */
export function convertToBook(blocks: AlbumBlock[], takenAtById: Record<string, string>, coverPhotoId: string | null): AlbumBlock[] {
  if (blocks.some(isPage)) return blocks;
  const pages = bookPages(blocks, takenAtById, coverPhotoId);
  const pool: AlbumBlock[] = [];
  for (const b of blocks) {
    if (b.type === "PHOTO_GROUP") pool.push(...(b.data.photoIds ?? []).map((photoId) => makeBlock("PHOTO", { photoId })));
    else if (!LEGACY_STORY_TYPES.has(b.type) && !((b.type === "TEXT" || b.type === "HEADING") && b.gridX == null)) pool.push(b);
  }
  return [...pool, ...pages];
}

/** Album photos that aren't on any page yet. */
export function photosNotOnPages(blocks: AlbumBlock[]): string[] {
  const onPages = new Set(blocks.filter(isPage).flatMap(pagePhotoIds));
  return blocks.flatMap((b) => (b.type === "PHOTO" && b.photoId && !onPages.has(b.photoId) ? [b.photoId] : []));
}
