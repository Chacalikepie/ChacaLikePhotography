import { describe, expect, it } from "vitest";
import { birdFamilyName, familyPositions, sectionsByFamily } from "./families";

describe("bird families", () => {
  it("uses eBird's family names", () => {
    expect(birdFamilyName("Ardeidae")).toBe("Herons, Egrets, and Bitterns");
    expect(birdFamilyName("Anatidae")).toBe("Ducks, Geese, and Waterfowl");
    expect(birdFamilyName("Nopeidae")).toBeNull();
    expect(birdFamilyName(null)).toBeNull();
  });
  it("orders families as in the checklist", () => {
    expect(familyPositions.Anatidae).toBeLessThan(familyPositions.Ardeidae);
  });
  it("splits birds into family sections in the given order, unknown families last", () => {
    const birds = [
      { name: "Canada Goose", family: "Anatidae" },
      { name: "Mallard", family: "Anatidae" },
      { name: "Mystery bird", family: null },
      { name: "Great Blue Heron", family: "Ardeidae" },
    ];
    expect(sectionsByFamily(birds).map((s) => [s.label, s.species.map((b) => b.name)])).toEqual([
      ["Ducks, Geese, and Waterfowl", ["Canada Goose", "Mallard"]],
      ["Herons, Egrets, and Bitterns", ["Great Blue Heron"]],
      ["Other birds", ["Mystery bird"]],
    ]);
  });
});
