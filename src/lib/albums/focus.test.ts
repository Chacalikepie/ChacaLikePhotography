import { describe, expect, it } from "vitest";
import { CENTER, dragFocus, nudgeFocus, objectPosition } from "./focus";

// A 3:2 landscape photo in a square frame overflows sideways only.
const photo = { width: 3000, height: 2000 };
const square = { width: 200, height: 200 }; // photo shown 300 × 200: 100px spare sideways

describe("dragFocus", () => {
  it("moves the photo with the pointer: dragging right shows more of the left", () => {
    expect(dragFocus(CENTER, 50, 0, square, photo)).toEqual([0, 50]);
    expect(dragFocus(CENTER, -25, 0, square, photo)).toEqual([75, 50]);
  });

  it("ignores the axis with nothing to crop", () => {
    expect(dragFocus(CENTER, 0, 80, square, photo)).toEqual([50, 50]);
  });

  it("stays within the photo", () => {
    expect(dragFocus([10, 50], 500, 0, square, photo)).toEqual([0, 50]);
    expect(dragFocus([90, 50], -500, 0, square, photo)).toEqual([100, 50]);
  });

  it("moves vertically for a tall crop of a landscape photo", () => {
    const wide = { width: 600, height: 100 }; // photo shown 600 × 400: 300px spare vertically
    expect(dragFocus(CENTER, 0, -150, wide, photo)).toEqual([50, 100]);
  });
});

describe("nudgeFocus / objectPosition", () => {
  it("nudges by arrow key and ignores other keys", () => {
    expect(nudgeFocus(CENTER, "ArrowLeft")).toEqual([48, 50]);
    expect(nudgeFocus([0, 100], "ArrowDown")).toEqual([0, 100]);
    expect(nudgeFocus(CENTER, "a")).toBeNull();
  });

  it("formats as CSS", () => {
    expect(objectPosition([12.5, 80])).toBe("12.5% 80%");
    expect(objectPosition(undefined)).toBeUndefined();
  });
});
