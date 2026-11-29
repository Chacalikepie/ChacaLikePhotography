"use client";

import { useState, useTransition } from "react";
import { getPhotoLocations } from "@/lib/albums/actions";
import type { BlockData, MapMarker } from "@/lib/albums/types";
import { formatTakenDate } from "@/lib/photos/format";
import { MapView } from "@/components/layouts/MapView";

/** Group nearby GPS points (≈1 km) so a day of photos becomes one marker, not fifty. */
function clusterLocations(points: { lat: number; lng: number; takenAt: string }[]): MapMarker[] {
  const out: MapMarker[] = [];
  for (const p of points) {
    const near = out.some((m) => Math.abs(m.lat - p.lat) < 0.01 && Math.abs(m.lng - p.lng) < 0.01);
    if (!near) out.push({ lat: p.lat, lng: p.lng, label: formatTakenDate(p.takenAt) });
  }
  return out;
}

function fitView(markers: MapMarker[]) {
  const lats = markers.map((m) => m.lat);
  const lngs = markers.map((m) => m.lng);
  const span = Math.max(Math.max(...lats) - Math.min(...lats), Math.max(...lngs) - Math.min(...lngs));
  const zoom = span < 0.05 ? 13 : span < 0.5 ? 10 : span < 3 ? 8 : span < 15 ? 5 : 3;
  return { lat: (Math.max(...lats) + Math.min(...lats)) / 2, lng: (Math.max(...lngs) + Math.min(...lngs)) / 2, zoom };
}

export function MapBlockEditor({
  data, onChange, albumPhotoIds,
}: {
  data: BlockData;
  onChange: (d: Partial<BlockData>) => void;
  albumPhotoIds: string[];
}) {
  const markers = data.markers ?? [];
  const [loading, startLoading] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const lat = data.lat ?? 20;
  const lng = data.lng ?? 0;
  const zoom = data.zoom ?? 2;

  function fromPhotos() {
    startLoading(async () => {
      const points = await getPhotoLocations(albumPhotoIds);
      if (!points.length) { setMessage("None of this album's photos have GPS data."); return; }
      const next = clusterLocations(points);
      setMessage(`Added ${next.length} place${next.length === 1 ? "" : "s"} from ${points.length} photos. Rename or remove any you don't want to share.`);
      onChange({ markers: next, ...fitView(next) });
    });
  }

  const setMarker = (i: number, m: Partial<MapMarker>) =>
    onChange({ markers: markers.map((x, j) => (j === i ? { ...x, ...m } : x)) });

  return (
    <div className="space-y-3">
      <div className="h-72 overflow-hidden rounded">
        <MapView
          lat={lat} lng={lng} zoom={zoom} markers={markers}
          onMapClick={(la, ln) => onChange({ markers: [...markers, { lat: la, lng: ln, label: "" }] })}
          onViewChange={(la, ln, z) => onChange({ lat: la, lng: ln, zoom: z })}
        />
      </div>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <span className="text-neutral-500">Click the map to add a marker. Pan and zoom to set the view.</span>
        <button onClick={fromPhotos} disabled={loading || !albumPhotoIds.length} className="rounded border border-neutral-700 px-3 py-1 hover:border-neutral-500 disabled:opacity-40">
          {loading ? "Finding…" : "Use photo locations"}
        </button>
      </div>
      {message && <p className="text-sm text-amber-300">{message}</p>}
      {markers.length > 0 && (
        <ul className="space-y-1 text-sm">
          {markers.map((m, i) => (
            <li key={i} className="flex items-center gap-2">
              <span className="w-5 text-neutral-500">{i + 1}.</span>
              <input
                value={m.label ?? ""} placeholder="Label (optional)"
                onChange={(e) => setMarker(i, { label: e.target.value })}
                className="min-w-0 flex-1 rounded border border-neutral-700 bg-neutral-900 px-2 py-1"
              />
              <span className="hidden text-xs text-neutral-600 sm:inline">{m.lat.toFixed(3)}, {m.lng.toFixed(3)}</span>
              <button onClick={() => onChange({ markers: markers.filter((_, j) => j !== i) })} className="px-1 text-neutral-500 hover:text-white" aria-label="Remove marker">✕</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
