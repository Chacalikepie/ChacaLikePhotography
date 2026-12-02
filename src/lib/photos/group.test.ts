import { describe, expect, it } from "vitest";
import { groupByAddedDay, groupByYearMonth } from "./group";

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

describe("groupByAddedDay", () => {
  // Local-time dates, so the test passes in any time zone.
  const a = (id: string, y: number, m: number, d: number, h: number) => ({ id, createdAt: new Date(y, m - 1, d, h) });

  it("groups most recently added first, one group per upload day", () => {
    const groups = groupByAddedDay([
      a("old", 2025, 12, 30, 9),
      a("morning", 2026, 12, 2, 8),
      a("evening", 2026, 12, 2, 21),
      a("yesterday", 2026, 12, 1, 23),
    ]);
    expect(groups.map((y) => y.year)).toEqual([2026, 2025]);
    expect(groups[0].months.map((g) => g.key)).toEqual(["2026-12-02", "2026-12-01"]);
    expect(groups[0].months[0].photos.map((x) => x.id)).toEqual(["evening", "morning"]);
    expect(groups[0].months[0].label).toBe("Added Wed, December 2, 2026");
    expect(groups[0].count).toBe(3);
  });
});
