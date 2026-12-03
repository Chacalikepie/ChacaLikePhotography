import { geoEqualEarth, type GeoProjection } from "d3-geo";

/**
 * The travel map's projection, shared by the server (which draws the land) and the browser
 * (which places pins and turns a click back into a latitude/longitude). Equal Earth keeps
 * parallels straight, so the map is cropped by latitude: Antarctica and the far Arctic are
 * left off. Everything is in a fixed 1000-unit-wide coordinate space; the SVG scales it.
 */
export const MAP_WIDTH = 1000;
export const MAP_NORTH = 84;
export const MAP_SOUTH = -57;

export function travelProjection(): GeoProjection {
  return geoEqualEarth().fitWidth(MAP_WIDTH, { type: "Sphere" });
}

const p = travelProjection();
/** Top edge of the cropped map, in projected units. */
export const MAP_TOP = p([0, MAP_NORTH])![1];
// Rounded so the server and the browser agree on it exactly (it ends up in the HTML).
export const MAP_HEIGHT = Math.round((p([0, MAP_SOUTH])![1] - MAP_TOP) * 100) / 100;

/** A latitude/longitude as a point on the map (0..MAP_WIDTH × 0..MAP_HEIGHT). */
export function toMapPoint(lat: number, lng: number): [number, number] {
  const [x, y] = p([lng, lat])!;
  return [x, y - MAP_TOP];
}

/** A point on the map back to latitude/longitude (null off the edge of the world). */
export function fromMapPoint(x: number, y: number): { lat: number; lng: number } | null {
  const ll = p.invert?.([x, y + MAP_TOP]);
  if (!ll || !Number.isFinite(ll[0]) || !Number.isFinite(ll[1]) || Math.abs(ll[0]) > 180 || Math.abs(ll[1]) > 90) return null;
  // Outside the world's outline the inverse returns nonsense; it only counts if it maps back.
  const [bx, by] = p(ll)!;
  if (Math.hypot(bx - x, by - (y + MAP_TOP)) > 0.5) return null;
  return { lat: ll[1], lng: ll[0] };
}
