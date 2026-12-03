"use server";

import { z } from "zod";
import { requireAdmin } from "@/lib/auth";

export type PlaceResult = { label: string; short: string; lat: number; lng: number };

type NominatimHit = {
  display_name: string;
  name?: string;
  lat: string;
  lon: string;
  address?: { country?: string };
};

/**
 * Look up a place by name for the album's Travel pin (OpenStreetMap's free geocoder,
 * Nominatim). Only the search text is sent; it's admin-only and called on demand, well within
 * Nominatim's one-request-a-second policy.
 */
export async function searchPlaces(query: string): Promise<PlaceResult[]> {
  await requireAdmin();
  const q = z.string().trim().min(2).max(200).parse(query);
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.search = new URLSearchParams({ q, format: "jsonv2", limit: "6", addressdetails: "1" }).toString();
  const res = await fetch(url, {
    headers: { "User-Agent": "photo-portfolio-admin/1.0", "Accept-Language": "en" },
    cache: "no-store",
    signal: AbortSignal.timeout(8_000),
  });
  if (!res.ok) throw new Error(`Place search failed (${res.status})`);
  const hits = (await res.json()) as NominatimHit[];
  return hits.map((h) => {
    const first = h.name || h.display_name.split(",")[0].trim();
    const country = h.address?.country;
    return {
      label: h.display_name,
      short: country && country !== first ? `${first}, ${country}` : first,
      lat: Number(h.lat),
      lng: Number(h.lon),
    };
  });
}
