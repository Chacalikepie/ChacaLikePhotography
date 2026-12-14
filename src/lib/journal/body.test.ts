import { describe, expect, it } from "vitest";
import { embedLine, embeddedIds, excerpt, parseBody, postSlug } from "./body";

describe("parseBody", () => {
  it("splits text and embeds in order", () => {
    const body = "Intro **bold**.\n\n[[photo a1]]\n\nMiddle.\n[[row b1 b2, b3 | Three herons]]\n[[wide c1|Dawn]]\nEnd.";
    expect(parseBody(body)).toEqual([
      { kind: "text", text: "Intro **bold**." },
      { kind: "photo", ids: ["a1"], caption: null },
      { kind: "text", text: "Middle." },
      { kind: "row", ids: ["b1", "b2", "b3"], caption: "Three herons" },
      { kind: "wide", ids: ["c1"], caption: "Dawn" },
      { kind: "text", text: "End." },
    ]);
  });

  it("only treats whole lines as embeds", () => {
    expect(parseBody("See [[photo a1]] here")).toEqual([{ kind: "text", text: "See [[photo a1]] here" }]);
    expect(parseBody("[[video a1]]")).toEqual([{ kind: "text", text: "[[video a1]]" }]);
  });

  it("keeps one photo for single embeds, and handles CRLF and case", () => {
    expect(parseBody("[[PHOTO a1 a2]]\r\n")).toEqual([{ kind: "photo", ids: ["a1"], caption: null }]);
  });

  it("returns nothing for an empty body", () => {
    expect(parseBody("  \n\n ")).toEqual([]);
  });
});

describe("embeddedIds / embedLine", () => {
  it("lists ids once, in order", () => {
    expect(embeddedIds("[[row a b]]\ntext\n[[photo b]]\n[[wide c]]")).toEqual(["a", "b", "c"]);
  });
  it("round-trips", () => {
    expect(parseBody(embedLine("row", ["x", "y"]))).toEqual([{ kind: "row", ids: ["x", "y"], caption: null }]);
  });
});

describe("excerpt", () => {
  it("uses the first paragraph that isn't a heading, without Markdown", () => {
    expect(excerpt("## Morning\n\n[[photo a]]\n\nA **great** [egret](https://x.y) stood *still*.\n\nMore.")).toBe(
      "A great egret stood still.",
    );
  });
  it("cuts long text at a word", () => {
    const e = excerpt("word ".repeat(100), 30);
    expect(e.endsWith("…")).toBe(true);
    expect(e.length).toBeLessThanOrEqual(31);
    expect(e).not.toMatch(/\s…$/);
  });
});

describe("postSlug", () => {
  it("makes URL-safe slugs", () => {
    expect(postSlug("A Morning at the Marsh!")).toBe("a-morning-at-the-marsh");
    expect(postSlug("Café & Crème")).toBe("cafe-creme");
    expect(postSlug("!!!")).toBe("");
  });
});
