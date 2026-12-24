"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useState } from "react";
import { CircleMarker, MapContainer, TileLayer, Tooltip, useMap, useMapEvents } from "react-leaflet";
import type { MapViewProps } from "./MapView";

function Events({ onMapClick, onViewChange }: Pick<MapViewProps, "onMapClick" | "onViewChange">) {
  useMapEvents({
    click: (e) => onMapClick?.(e.latlng.lat, e.latlng.lng),
    moveend: (e) => {
      const c = e.target.getCenter();
      onViewChange?.(c.lat, c.lng, e.target.getZoom());
    },
  });
  return null;
}

/**
 * On a touch screen, one finger scrolls the page instead of grabbing the map (so a map that
 * fills the screen can't trap you); two fingers pan and pinch it. With dragging off, Leaflet's
 * container CSS becomes `touch-action: pan-x pan-y`, so the browser scrolls on one finger, and
 * Leaflet's two-finger touch zoom moves the map too. Mouse/trackpad devices are left alone.
 */
function TouchGestures() {
  const map = useMap();
  const [hint, setHint] = useState(false);
  useEffect(() => {
    if (!window.matchMedia("(pointer: coarse)").matches) return;
    map.dragging.disable();
    const el = map.getContainer();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onMove = (e: TouchEvent) => {
      if (e.touches.length !== 1) return setHint(false);
      setHint(true);
      clearTimeout(timer);
      timer = setTimeout(() => setHint(false), 1500);
    };
    el.addEventListener("touchmove", onMove, { passive: true });
    return () => {
      el.removeEventListener("touchmove", onMove);
      clearTimeout(timer);
      map.dragging.enable();
    };
  }, [map]);
  return (
    <div
      aria-hidden
      className={`pointer-events-none absolute inset-x-0 bottom-6 z-[1000] mx-auto w-fit rounded-full bg-neutral-950/85 px-3 py-1 text-xs text-neutral-300 transition-opacity ${hint ? "opacity-100" : "opacity-0"}`}
    >
      Use two fingers to move the map
    </div>
  );
}

/** MapContainer only reads center/zoom once; follow later prop changes (e.g. "use photo locations"). */
function SyncView({ lat, lng, zoom }: { lat: number; lng: number; zoom: number }) {
  const map = useMap();
  useEffect(() => {
    const c = map.getCenter();
    if (Math.abs(c.lat - lat) > 1e-6 || Math.abs(c.lng - lng) > 1e-6 || map.getZoom() !== zoom) {
      map.setView([lat, lng], zoom);
    }
  }, [map, lat, lng, zoom]);
  return null;
}

export default function MapViewInner({
  lat, lng, zoom, markers, interactive = true, onMapClick, onViewChange, className = "",
}: MapViewProps) {
  return (
    <MapContainer
      center={[lat, lng]}
      zoom={zoom}
      scrollWheelZoom={false}
      dragging={interactive}
      zoomControl={interactive}
      doubleClickZoom={interactive}
      attributionControl
      className={`h-full w-full ${className}`}
    >
      <TileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        crossOrigin
      />
      {markers.map((m, i) => (
        <CircleMarker
          key={`${m.lat},${m.lng},${i}`}
          center={[m.lat, m.lng]}
          radius={7}
          pathOptions={{ color: "#fff", weight: 2, fillColor: "#e11d48", fillOpacity: 1 }}
        >
          {m.label && (
            <Tooltip permanent={!interactive} direction="top" offset={[0, -6]}>
              {m.label}
            </Tooltip>
          )}
        </CircleMarker>
      ))}
      <SyncView lat={lat} lng={lng} zoom={zoom} />
      {interactive && <TouchGestures />}
      {(onMapClick || onViewChange) && <Events onMapClick={onMapClick} onViewChange={onViewChange} />}
    </MapContainer>
  );
}
