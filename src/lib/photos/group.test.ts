import { describe, expect, it } from "vitest";
import { groupByYearMonth } from "./group";

const p = (id: string, iso: string) => ({ id, takenAt: new Date(iso) });

describe("groupByYearMonth", () => {
  it("groups newest first by year then month", () => {
    const groups = groupByYearMonth([
      p("a", "2023-12-31T23:59:00Z"),
      p("b", "2024-07-02T10:00:00Z"),
      p("c", "2024-07-20T10:00:00Z"),
      p("d", "2024-01-05T10:00:00Z"),
    ]);
    expect(groups.map((y) => y.year)).toEqual([2024, 2023]);
    expect(groups[0].count).toBe(3);
    expect(groups[0].months.map((m) => m.label)).toEqual(["July 2024", "January 2024"]);
    expect(groups[0].months[0].photos.map((x) => x.id)).toEqual(["c", "b"]);
    expect(groups[1].months[0].key).toBe("2023-12");
  });

  it("uses UTC fields so a late-night photo stays on its day", () => {
    const [y] = groupByYearMonth([p("a", "2024-01-31T23:30:00Z")]);
    expect(y.months[0].month).toBe(1);
  });

  it("accepts ISO strings", () => {
    const [y] = groupByYearMonth([{ id: "a", takenAt: "2022-05-01T00:00:00.000Z" }]);
    expect(y.months[0].label).toBe("May 2022");
  });

  it("handles empty input", () => {
    expect(groupByYearMonth([])).toEqual([]);
  });
});
