import { describe, expect, it } from "vitest";
import { makeBlock } from "./blocks";
import {
  autoPages, bookPages, bookPartPages, changeTemplate, clampCell, convertToBook, defaultCells, hasLegacyStory,
  makePage, pagePhotoIds, photosNotOnPages, syncCells,
} from "./book";

const takenAt: Record<string, string> = {
  a: "2024-07-15T09:00:00.000Z",
  b: "2024-07-15T12:00:00.000Z",
  c: "2024-07-15T15:00:00.000Z",
  d: "2024-07-17T10:00:00.000Z",
  e: "2024-07-17T11:00:00.000Z",
};
const summary = (pages: ReturnType<typeof autoPages>) =>
  pages.map((p) => `${p.data.template}${p.data.label ? `(${p.data.label})` : ""}:${(p.data.photoIds ?? []).join("")}`);

describe("autoPages", () => {
  it("makes a cover, a story page per day, then tiles/full pages", () => {
    expect(summary(autoPages(["a", "b", "c", "d", "e"], takenAt))).toEqual([
      "COVER:a",
      "SPLIT(Day 1):a",
      "TILES:bc",
      "SPLIT_REVERSE(Day 3):d",
      "FULL:e",
    ]);
  });

  it("uses the chosen cover photo and can skip the cover", () => {
    expect(summary(autoPages(["a"], takenAt, { coverPhotoId: "z" }))[0]).toBe("COVER:z");
    expect(summary(autoPages(["a"], takenAt, { cover: false }))).toEqual(["SPLIT(Day 1):a"]);
  });

  it("splits a big day into tile pages of up to 4 (5 stays together)", () => {
    const ids = Array.from({ length: 10 }, (_, i) => `p${i}`);
    const t = Object.fromEntries(ids.map((id) => [id, "2024-01-01T10:00:00.000Z"]));
    expect(autoPages(ids, t, { cover: false }).map((p) => (p.data.photoIds ?? []).length)).toEqual([1, 4, 5]);
  });
});

describe("tiles and grid cells", () => {
  it("fills the 12 × 8 page without overlaps for 1–12 photos", () => {
    for (let n = 1; n <= 12; n++) {
      const cells = defaultCells(Array.from({ length: n }, (_, i) => `p${i}`));
      expect(cells).toHaveLength(n);
      const covered = new Set<string>();
      for (const c of cells) {
        expect(c.x + c.w).toBeLessThanOrEqual(12);
        expect(c.y + c.h).toBeLessThanOrEqual(8);
        for (let x = c.x; x < c.x + c.w; x++) for (let y = c.y; y < c.y + c.h; y++) {
          expect(covered.has(`${x},${y}`)).toBe(false);
          covered.add(`${x},${y}`);
        }
      }
    }
  });

  it("syncCells keeps positions for unchanged photos and re-lays out when photos are added", () => {
    const cells = [{ id: "1", photoId: "a", x: 2, y: 2, w: 3, h: 3 }, { id: "t", photoId: null, text: "hi", x: 0, y: 0, w: 2, h: 1 }];
    expect(syncCells(cells, ["a"])).toEqual(cells.slice(0, 1).concat(cells[1]));
    expect(syncCells(cells, [])).toEqual([cells[1]]);
    const grown = syncCells(cells, ["a", "b"]);
    expect(grown.filter((c) => c.photoId).map((c) => c.photoId)).toEqual(["a", "b"]);
    expect(grown.find((c) => c.photoId === null)?.text).toBe("hi");
  });

  it("clampCell keeps cells on the page", () => {
    expect(clampCell({ id: "x", photoId: null, x: 11, y: 7, w: 4, h: 4 })).toMatchObject({ x: 8, y: 4, w: 4, h: 4 });
  });
});

describe("changeTemplate", () => {
  it("keeps photos and text when switching, building grid cells as needed", () => {
    const page = makePage("TILES", { photoIds: ["a", "b", "c"], heading: "Hello" });
    const split = changeTemplate(page, "SPLIT");
    expect(split.data.photoIds).toEqual(["a"]);
    expect(split.data.heading).toBe("Hello");
    const grid = changeTemplate(page, "GRID");
    expect(grid.data.cells?.map((c) => c.photoId)).toEqual(["a", "b", "c"]);
    expect(pagePhotoIds(grid)).toEqual(["a", "b", "c"]);
  });
});

describe("old scrolling stories", () => {
  const legacy = [
    makeBlock("HEADING", { data: { text: "Our trip" } }),
    makeBlock("DATE_MARKER", { data: { label: "Day 1", date: "2024-07-15" } }),
    makeBlock("PHOTO", { photoId: "a" }),
    makeBlock("PHOTO", { photoId: "b", data: { caption: "Beach" } }),
    makeBlock("PHOTO_GROUP", { data: { photoIds: ["c", "d"] } }),
    makeBlock("MAP", { data: { lat: 1, lng: 2, zoom: 5, markers: [] } }),
    makeBlock("TEXT", { data: { text: "The end." } }),
  ];

  it("are detected", () => {
    expect(hasLegacyStory(legacy)).toBe(true);
    expect(hasLegacyStory([makeBlock("PHOTO", { photoId: "a" }), makeBlock("TEXT", { gridX: 0, gridY: 0, gridW: 12, gridH: 2 })])).toBe(false);
  });

  it("become pages in the same order", () => {
    expect(summary(bookPages(legacy, takenAt))).toEqual([
      "COVER:a",
      "SPLIT(Day 1):a",
      "FULL:b",
      "TILES:cd",
      "MAP:",
      "TEXT:",
    ]);
    const split = bookPages(legacy, takenAt)[1];
    expect(split.data.heading).toBe("Our trip");
  });

  it("convertToBook keeps every photo in the album and drops story-only blocks", () => {
    const out = convertToBook(legacy, takenAt, null);
    expect(out.filter((b) => b.type === "PHOTO").map((b) => b.photoId)).toEqual(["a", "b", "c", "d"]);
    expect(out.some((b) => ["MAP", "DATE_MARKER", "PHOTO_GROUP", "HEADING"].includes(b.type))).toBe(false);
    expect(photosNotOnPages(out)).toEqual([]);
  });
});

describe("photosNotOnPages", () => {
  it("lists album photos missing from every page", () => {
    const blocks = [makeBlock("PHOTO", { photoId: "a" }), makeBlock("PHOTO", { photoId: "b" }), makePage("FULL", { photoIds: ["a"] })];
    expect(photosNotOnPages(blocks)).toEqual(["b"]);
  });
});

describe("bookPartPages", () => {
  const pages = autoPages(["a", "b", "c", "d", "e"], takenAt);

  it("splits the first Cover page from the interior", () => {
    expect(summary(bookPartPages(pages, "cover"))).toEqual(["COVER:a"]);
    expect(summary(bookPartPages(pages, "interior"))).toEqual(["SPLIT(Day 1):a", "TILES:bc", "SPLIT_REVERSE(Day 3):d", "FULL:e"]);
    expect(bookPartPages(pages, "all")).toBe(pages);
  });

  it("has no cover part for a book without a Cover page", () => {
    const noCover = autoPages(["a", "d"], takenAt, { cover: false });
    expect(bookPartPages(noCover, "cover")).toEqual([]);
    expect(bookPartPages(noCover, "interior")).toEqual(noCover);
  });
});
