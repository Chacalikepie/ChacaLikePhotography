import { describe, expect, it } from "vitest";
import { clickSelect } from "./selection";

const order = ["a", "b", "c", "d", "e"];
const sorted = (s: Set<string>) => [...s].sort();

describe("clickSelect", () => {
  it("toggles a single item without an anchor", () => {
    expect(sorted(clickSelect(new Set(), order, "c", null))).toEqual(["c"]);
    expect(sorted(clickSelect(new Set(["c"]), order, "c", null))).toEqual([]);
  });

  it("selects the range between anchor and target, in either direction", () => {
    expect(sorted(clickSelect(new Set(["b"]), order, "d", "b"))).toEqual(["b", "c", "d"]);
    expect(sorted(clickSelect(new Set(["d"]), order, "a", "d"))).toEqual(["a", "b", "c", "d"]);
  });

  it("keeps selections outside the range", () => {
    expect(sorted(clickSelect(new Set(["a", "d"]), order, "e", "d"))).toEqual(["a", "d", "e"]);
  });

  it("deselects the range when the target was already selected", () => {
    expect(sorted(clickSelect(new Set(["a", "b", "c", "d"]), order, "c", "a"))).toEqual(["d"]);
  });

  it("skips items that can't be selected", () => {
    expect(sorted(clickSelect(new Set(), order, "e", "a", (id) => id !== "c"))).toEqual(["a", "b", "d", "e"]);
  });

  it("falls back to a toggle when the anchor is gone", () => {
    expect(sorted(clickSelect(new Set(), order, "b", "zzz"))).toEqual(["b"]);
  });
});
