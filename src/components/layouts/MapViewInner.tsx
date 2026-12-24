"use client";

import "leaflet/dist/leaflet.css";
import { createLeafletContext, LeafletContext, type LeafletContextInterface } from "@react-leaflet/core";
import { Map as LeafletMap, type LatLngExpression, type MapOptions } from "leaflet";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { CircleMarker, TileLayer, Tooltip, useMap, useMapEvents } from "react-leaflet";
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

/**
 * react-leaflet's MapContainer, but the map survives React disconnecting and reconnecting its
 * effects. React's development checks do that to a component that moves (e.g. reordering
 * story pages in the editor). MapContainer destroys the map on disconnect and never makes a
 * new one, so the markers then crash adding themselves to it ("reading 'appendChild'").
 * Here the map is destroyed a moment after a real unmount, and a reconnect cancels that.
 */
function StableMapContainer({
  center, zoom, className, children, ...options
}: MapOptions & { center: LatLngExpression; zoom: number; className: string; children: ReactNode }) {
  const [context, setContext] = useState<LeafletContextInterface | null>(null);
  const map = useRef<LeafletMap | null>(null);
  const removal = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // Like MapContainer, the options and starting view are only read once (SyncView follows the view).
  const ref = useCallback((node: HTMLDivElement | null) => {
    if (!node || map.current) return;
    map.current = new LeafletMap(node, options).setView(center, zoom);
    setContext(createLeafletContext(map.current));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    clearTimeout(removal.current);
    return () => {
      const m = map.current;
      removal.current = setTimeout(() => m?.remove());
    };
  }, []);
  return (
    <div ref={ref} className={className}>
      {context && <LeafletContext value={context}>{children}</LeafletContext>}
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
    <StableMapContainer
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
    </StableMapContainer>
  );
}
