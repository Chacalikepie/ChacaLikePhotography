"use client";

import { useState } from "react";
import { searchPlaces, type PlaceResult } from "@/lib/travel/actions";
import { formatDateRange } from "@/lib/photos/format";
import type { AlbumState } from "@/lib/albums/types";
import { TravelMap } from "@/components/travel/TravelMap";

/**
 * The album's pin on the public Travel map: click the map to drop it, or search for a place.
 * Saved with the rest of the album (autosave). An album with a pin is listed on /travel.
 */
export function TravelPinEditor({
  state, patch,
}: {
  state: AlbumState;
  patch: (p: Partial<AlbumState>) => void;
}) {
  const has = state.mapLat !== null && state.mapLng !== null;
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PlaceResult[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Open zoomed in on an existing pin; fly to search results.
  const [focus, setFocus] = useState(has ? { lat: state.mapLat!, lng: state.mapLng!, zoom: 4 } : null);

  async function search(e: React.FormEvent) {
    e.preventDefault();
    if (query.trim().length < 2) return;
    setSearching(true);
    setError(null);
    try {
      setResults(await searchPlaces(query));
    } catch {
      setError("Search didn't work. Check your connection, or click the map instead.");
    } finally {
      setSearching(false);
    }
  }

  function choose(r: PlaceResult) {
    // Fill the album's Location too, if it's still empty.
    patch({ mapLat: r.lat, mapLng: r.lng, ...(state.location ? {} : { location: r.short }) });
    setFocus({ lat: r.lat, lng: r.lng, zoom: 6 });
    setResults(null);
  }

  const input = "w-full rounded border border-neutral-700 bg-neutral-900 px-3 py-2";
  return (
    <section className="space-y-3 border-t border-neutral-800 pt-6">
      <div>
        <h2 className="font-medium">Travel map pin</h2>
        <p className="text-sm text-neutral-500">
          Albums with a pin appear on the public Travel page (once published). Click the map to drop the pin, or search for a place.
          To keep a trip off the Albums page, untick &ldquo;On Albums page&rdquo; at the top.
        </p>
      </div>

      <form onSubmit={search} className="flex max-w-2xl gap-2 text-sm">
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search for a place, e.g. Kyoto" className={input} />
        <button disabled={searching} className="shrink-0 rounded border border-neutral-700 px-3 py-2 hover:border-neutral-500 disabled:opacity-50">
          {searching ? "Searching…" : "Search"}
        </button>
      </form>
      {error && <p className="text-sm text-red-400">{error}</p>}
      {results && (
        <ul className="max-w-2xl divide-y divide-neutral-800 rounded border border-neutral-800 text-sm">
          {results.length === 0 && <li className="px-3 py-2 text-neutral-500">Nothing found.</li>}
          {results.map((r, i) => (
            <li key={i}>
              <button type="button" onClick={() => choose(r)} className="w-full px-3 py-2 text-left hover:bg-neutral-900">
                {r.label}
              </button>
            </li>
          ))}
        </ul>
      )}

      <TravelMap
        pins={has ? [{
          id: "this",
          lat: state.mapLat!,
          lng: state.mapLng!,
          title: state.title,
          location: state.location,
          dates: formatDateRange(state.startDate, state.endDate),
        }] : []}
        onPick={(lat, lng) => patch({ mapLat: lat, mapLng: lng })}
        focus={focus}
        className="max-w-4xl"
      />

      <div className="flex flex-wrap items-center gap-4 text-sm text-neutral-400">
        {has ? (
          <>
            <span className="tabular-nums">
              {Math.abs(state.mapLat!).toFixed(4)}° {state.mapLat! >= 0 ? "N" : "S"}, {Math.abs(state.mapLng!).toFixed(4)}° {state.mapLng! >= 0 ? "E" : "W"}
            </span>
            <button type="button" onClick={() => patch({ mapLat: null, mapLng: null })} className="text-red-400 hover:text-red-300">
              Remove pin
            </button>
          </>
        ) : (
          <span>No pin: this album isn&apos;t on the Travel map.</span>
        )}
      </div>
    </section>
  );
}
