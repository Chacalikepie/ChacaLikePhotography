import { describe, expect, it } from "vitest";
import { filterPath, readFilters } from "./filterPath";

const code = (path: string | null) => path?.split("/").at(-1);

describe("filterPath", () => {
  it("is null without known filters, so the plain page is used", () => {
    expect(filterPath("/wildlife", new URLSearchParams(""))).toBeNull();
    expect(filterPath("/wildlife", new URLSearchParams("utm_source=x&group="))).toBeNull();
  });

  it("round-trips the known filters and drops the rest", () => {
    const path = filterPath("/favorites", new URLSearchParams("year=2024&tag=heron&_rsc=abc&view=rows"));
    expect(path).toMatch(/^\/favorites\/f\/[A-Za-z0-9_-]+$/);
    expect(readFilters("/favorites", code(path))).toEqual({ year: "2024", tag: "heron", view: "rows" });
  });

  it("gives the same path whatever the parameter order (one cache entry)", () => {
    expect(filterPath("/wildlife", new URLSearchParams("sort=az&group=birds"))).toBe(
      filterPath("/wildlife", new URLSearchParams("group=birds&sort=az")),
    );
  });

  it("keeps non-ASCII values", () => {
    const path = filterPath("/journal", new URLSearchParams("category=café"));
    expect(readFilters("/journal", code(path))).toEqual({ category: "café" });
  });

  it("ignores codes it can't read", () => {
    expect(readFilters("/journal", "%%%not-base64")).toEqual({});
    expect(readFilters("/journal", undefined)).toEqual({});
  });
});
