import { describe, expect, it } from "vitest";
import { cleanTagName, cleanTagNames, splitTagInput, tagSlug } from "./normalize";

describe("tag names", () => {
  it("tidies what was typed", () => {
    expect(cleanTagName("  #Street   Photography ")).toBe("Street Photography");
    expect(cleanTagName("x".repeat(60))).toHaveLength(40);
  });

  it("makes URL slugs, keeping non-Latin letters", () => {
    expect(tagSlug("Street Photography")).toBe("street-photography");
    expect(tagSlug("Café & Bars")).toBe("cafe-bars");
    expect(tagSlug("京都")).toBe("京都");
    expect(tagSlug("Film 35mm")).toBe("film-35mm");
    expect(tagSlug("!!!")).toBe("");
  });

  it("drops duplicates case-insensitively and empties", () => {
    expect(cleanTagNames(["Beach", "beach", " BEACH ", "", "!!!", "Sunset"])).toEqual(["Beach", "Sunset"]);
  });

  it("splits comma-separated input", () => {
    expect(splitTagInput("beach, sunset ,, #film")).toEqual(["beach", "sunset", "film"]);
  });
});
