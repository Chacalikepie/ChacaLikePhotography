import { describe, expect, it } from "vitest";
import {
  addPhotoBlocks,
  ensureGridPlacement,
  makeBlock,
  paginateGrid,
  photoIdsInOrder,
  removePhotoFromBlocks,
  removePhotosFromBlocks,
  reorderSubset,
  slugify,
} from "./blocks";

const photo = (photoId: string) => makeBlock("PHOTO", { photoId });
const text = (t: string) => makeBlock("TEXT", { data: { text: t } });

describe("photoIdsInOrder", () => {
  it("includes group photos in place", () => {
    const blocks = [photo("a"), makeBlock("PHOTO_GROUP", { data: { photoIds: ["b", "c"] } }), text("x"), photo("d")];
    expect(photoIdsInOrder(blocks)).toEqual(["a", "b", "c", "d"]);
  });
});

describe("addPhotoBlocks", () => {
  it("skips duplicates and places new photos under the grid", () => {
    const start = [{ ...photo("a"), gridX: 0, gridY: 0, gridW: 4, gridH: 4 }];
    const out = addPhotoBlocks(start, ["a", "b", "c", "b"]);
    expect(photoIdsInOrder(out)).toEqual(["a", "b", "c"]);
    expect(out[1]).toMatchObject({ gridX: 0, gridY: 4, gridW: 4, gridH: 4 });
    expect(out[2]).toMatchObject({ gridX: 4, gridY: 4 });
  });
});

describe("ensureGridPlacement", () => {
  it("places unplaced photos and text without touching placed ones", () => {
    const placed = { ...photo("a"), gridX: 8, gridY: 0, gridW: 4, gridH: 4 };
    const out = ensureGridPlacement([placed, text("hi"), photo("b"), makeBlock("MAP")]);
    expect(out[0]).toEqual(placed);
    expect(out[1]).toMatchObject({ gridX: 0, gridY: 4, gridW: 12, gridH: 2 });
    expect(out[2].gridY).toBeGreaterThanOrEqual(6);
    expect(out[3].gridX).toBeNull(); // maps don't go on the grid
  });
});

describe("reorderSubset", () => {
  it("moves photos while text stays where it was", () => {
    const [a, t, b, c] = [photo("a"), text("t"), photo("b"), photo("c")];
    const out = reorderSubset([a, t, b, c], (x) => x.type === "PHOTO", c.id, a.id);
    expect(out.map((x) => x.photoId ?? x.data.text)).toEqual(["c", "t", "a", "b"]);
  });
  it("is a no-op for unknown ids", () => {
    const blocks = [photo("a"), photo("b")];
    expect(reorderSubset(blocks, () => true, "nope", blocks[0].id)).toBe(blocks);
  });
});

describe("removePhotoFromBlocks", () => {
  it("also takes the photo off Story pages", () => {
    const page = makeBlock("PAGE", {
      data: { template: "GRID", photoIds: ["a", "b"], cells: [{ id: "c1", photoId: "a", x: 0, y: 0, w: 6, h: 8 }] },
    });
    const [out] = removePhotoFromBlocks([page], "a");
    expect(out.data.photoIds).toEqual(["b"]);
    expect(out.data.cells).toEqual([]);
  });

  it("removes the photo block and empties groups", () => {
    const out = removePhotoFromBlocks(
      [photo("a"), makeBlock("PHOTO_GROUP", { data: { photoIds: ["a"] } }), makeBlock("PHOTO_GROUP", { data: { photoIds: ["a", "b"] } })],
      "a",
    );
    expect(out).toHaveLength(1);
    expect(out[0].data.photoIds).toEqual(["b"]);
  });
});

describe("removePhotosFromBlocks", () => {
  it("removes several photos at once, everywhere they appear", () => {
    const page = makeBlock("PAGE", {
      data: { template: "GRID", photoIds: ["a", "b", "c"], cells: [{ id: "c1", photoId: "b", x: 0, y: 0, w: 6, h: 8 }] },
    });
    const out = removePhotosFromBlocks(
      [photo("a"), text("t"), photo("b"), makeBlock("PHOTO_GROUP", { data: { photoIds: ["a", "b"] } }), photo("c"), page],
      ["a", "b"],
    );
    expect(photoIdsInOrder(out)).toEqual(["c"]);
    expect(out.map((x) => x.type)).toEqual(["TEXT", "PHOTO", "PAGE"]);
    expect(out[2].data.photoIds).toEqual(["c"]);
    expect(out[2].data.cells).toEqual([]);
  });

  it("returns the same blocks when nothing is removed", () => {
    const blocks = [photo("a")];
    expect(removePhotosFromBlocks(blocks, [])).toBe(blocks);
  });
});

describe("paginateGrid", () => {
  it("splits by rows and makes y page-relative", () => {
    const blocks = [
      { ...photo("a"), gridX: 0, gridY: 0, gridW: 6, gridH: 4 },
      { ...photo("b"), gridX: 0, gridY: 10, gridW: 6, gridH: 4 },
      { ...photo("c"), gridX: 6, gridY: 6, gridW: 6, gridH: 6 }, // crosses the page edge → clipped
    ];
    const pages = paginateGrid(blocks, 8);
    expect(pages).toHaveLength(2);
    expect(pages[0].map((b) => b.photoId)).toEqual(["a", "c"]);
    expect(pages[0][1].gridH).toBe(2);
    expect(pages[1][0]).toMatchObject({ photoId: "b", gridY: 2 });
  });
});

describe("slugify", () => {
  it("makes URL-safe slugs", () => {
    expect(slugify("Japan — Spring 2024!")).toBe("japan-spring-2024");
    expect(slugify("Café São Paulo")).toBe("cafe-sao-paulo");
    expect(slugify("!!!")).toBe("album");
  });
});
