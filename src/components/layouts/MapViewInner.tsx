"use client";

import "leaflet/dist/leaflet.css";
import { useEffect } from "react";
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
      {(onMapClick || onViewChange) && <Events onMapClick={onMapClick} onViewChange={onViewChange} />}
    </MapContainer>
  );
}
