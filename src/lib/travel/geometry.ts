import { geoPath, type GeoPermissibleObjects } from "d3-geo";
import { merge, mesh } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import world from "world-atlas/countries-50m.json";
import { MAP_TOP, travelProjection } from "./projection";

export type WorldShapes = { land: string; borders: string };

/**
 * An SVG path in relative commands at 0.1-unit precision ("m12.3-4l1.2.5…"), skipping points
 * that round onto the one before. Less than half the size of d3's absolute output.
 */
export function compactPath(object: GeoPermissibleObjects): string {
  const projection = travelProjection();
  const [tx, ty] = projection.translate();
  projection.translate([tx, ty - MAP_TOP]);

  let out = "";
  let cx = 0, cy = 0; // current point, in tenths
  let sx = 0, sy = 0; // start of the current ring: "z" returns there
  let cmd = ""; // the last command letter written
  const add = (letter: string, dx: number, dy: number) => {
    const fmt = (n: number) => (n / 10).toString().replace(/^(-?)0\./, "$1.");
    const a = fmt(dx), b = fmt(dy);
    // A repeated command letter can be left out; numbers need a comma unless negative.
    const head = letter === cmd ? (a.startsWith("-") ? "" : ",") : letter;
    out += `${head}${a}${b.startsWith("-") ? "" : ","}${b}`;
    cmd = letter;
  };
  const ctx = {
    moveTo(x: number, y: number) {
      const ix = Math.round(x * 10), iy = Math.round(y * 10);
      add("m", ix - cx, iy - cy);
      cmd = "m*"; // a pair after "m" means lineto, so force an explicit "l" next
      cx = sx = ix; cy = sy = iy;
    },
    lineTo(x: number, y: number) {
      const ix = Math.round(x * 10), iy = Math.round(y * 10);
      if (ix === cx && iy === cy) return;
      add("l", ix - cx, iy - cy);
      cx = ix; cy = iy;
    },
    closePath() { out += "z"; cmd = ""; cx = sx; cy = sy; },
    arc() {},
  };
  geoPath(projection, ctx as never)(object);
  return out;
}

let cached: WorldShapes | null = null;

/**
 * The world as two SVG paths in the travel map's coordinates: all land as one shape, and the
 * borders between countries. Built once per server and cached.
 */
export function worldShapes(): WorldShapes {
  if (cached) return cached;
  const topo = world as unknown as Topology<{ countries: GeometryCollection }>;
  const countries = topo.objects.countries;
  cached = {
    land: compactPath(merge(topo, countries.geometries as never)),
    borders: compactPath(mesh(topo, countries, (a, b) => a !== b)),
  };
  return cached;
}
