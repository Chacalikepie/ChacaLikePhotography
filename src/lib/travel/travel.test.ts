import { describe, expect, it } from "vitest";
import { compactPath } from "./geometry";
import { fromMapPoint, MAP_HEIGHT, MAP_TOP, MAP_WIDTH, toMapPoint, travelProjection } from "./projection";

/** The absolute points of a path made of relative m/l/z commands. */
function points(d: string): [number, number][] {
  const res: [number, number][] = [];
  let x = 0, y = 0, sx = 0, sy = 0, cmd = "", pending: number | null = null;
  for (const tok of d.match(/[mlz]|-?(?:\d+\.?\d*|\.\d+)/g)!) {
    if (tok === "z") { x = sx; y = sy; continue; }
    if (tok === "m" || tok === "l") { cmd = tok; continue; }
    if (pending === null) { pending = Number(tok); continue; }
    x += pending; y += Number(tok); pending = null;
    if (cmd === "m") { sx = x; sy = y; cmd = "l"; } // pairs after a moveto are linetos
    res.push([x, y]);
  }
  return res;
}

describe("travel map projection", () => {
  it("round-trips a latitude/longitude through a map point", () => {
    for (const [lat, lng] of [[35.0116, 135.7681], [-33.8688, 151.2093], [64.1466, -21.9426], [0, 0]]) {
      const [x, y] = toMapPoint(lat, lng);
      expect(x).toBeGreaterThan(0);
      expect(x).toBeLessThan(MAP_WIDTH);
      expect(y).toBeGreaterThan(0);
      expect(y).toBeLessThan(MAP_HEIGHT);
      const back = fromMapPoint(x, y)!;
      expect(back.lat).toBeCloseTo(lat, 6);
      expect(back.lng).toBeCloseTo(lng, 6);
    }
  });

  it("puts the west on the left and the north at the top", () => {
    expect(toMapPoint(40, -74)[0]).toBeLessThan(toMapPoint(51.5, 0)[0]);
    expect(toMapPoint(60, 10)[1]).toBeLessThan(toMapPoint(-30, 10)[1]);
  });

  it("returns null off the edge of the world", () => {
    expect(fromMapPoint(-50, MAP_HEIGHT / 2)).toBeNull();
    expect(fromMapPoint(5, 5)).toBeNull(); // the top-left corner, outside the curved edge
  });
});

describe("compactPath", () => {
  it("draws the same points as the projection, in relative commands", () => {
    const square = {
      type: "MultiPolygon" as const,
      coordinates: [
        [[[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]]],
        [[[100, -20], [110, -20], [110, -10], [100, -20]]],
      ],
    };
    const d = compactPath(square);
    expect(d).toMatch(/^m/);
    expect(d).not.toMatch(/[ML]/); // relative only
    const pts = points(d);
    const p = travelProjection();
    for (const [lng, lat] of [[10, 10], [110, -10]]) {
      const [x, y] = p([lng, lat])!;
      const want = [Math.round(x * 10) / 10, Math.round((y - MAP_TOP) * 10) / 10];
      // The projection resamples edges, so look for the corner among the points.
      expect(pts.some(([px, py]) => Math.abs(px - want[0]) < 0.11 && Math.abs(py - want[1]) < 0.11)).toBe(true);
    }
  });
});
