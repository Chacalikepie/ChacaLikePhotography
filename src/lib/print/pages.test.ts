import { describe, expect, it } from "vitest";
import { contentBox, gridRowsPerPage, pageSize } from "./pages";

describe("page sizes", () => {
  it("rotates for landscape", () => {
    expect(pageSize("A4", "landscape")).toEqual({ widthMm: 297, heightMm: 210 });
  });
  it("subtracts margins", () => {
    expect(contentBox("A4", "portrait", 10)).toEqual({ widthMm: 190, heightMm: 277 });
  });
});

describe("gridRowsPerPage", () => {
  it("fits as many square rows as the page aspect allows", () => {
    // Square page, no gap: same number of rows as columns.
    expect(gridRowsPerPage({ widthMm: 200, heightMm: 200 }, 12, 0)).toBe(12);
    // A4 portrait content is ~1.46× taller than wide → 17 rows of a 12-col grid.
    expect(gridRowsPerPage(contentBox("A4", "portrait", 10), 12, 0)).toBe(17);
  });
});
