"use client";

import dynamic from "next/dynamic";
import type { MapMarker } from "@/lib/albums/types";

export type MapViewProps = {
  lat: number;
  lng: number;
  zoom: number;
  markers: MapMarker[];
  interactive?: boolean;
  /** Called when the map is clicked (editor: add a marker there). */
  onMapClick?: (lat: number, lng: number) => void;
  /** Called when the user pans/zooms (editor: remember the view). */
  onViewChange?: (lat: number, lng: number, zoom: number) => void;
  className?: string;
};

// Leaflet touches `window`, so it only ever loads in the browser.
export const MapView = dynamic<MapViewProps>(() => import("./MapViewInner"), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-neutral-900" />,
});
