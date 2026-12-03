"use client";

import Link from "next/link";
import { pointer, select } from "d3-selection";
import "d3-transition";
import { zoom as d3zoom, zoomIdentity, zoomTransform, type ZoomBehavior, type ZoomTransform } from "d3-zoom";
import { useEffect, useMemo, useRef, useState } from "react";
import { fromMapPoint, MAP_HEIGHT, MAP_WIDTH, toMapPoint } from "@/lib/travel/projection";
import type { PublicPhoto } from "@/lib/photos/types";
import { PhotoImage } from "@/components/gallery/PhotoImage";
import { LockIcon } from "@/components/site/AlbumUnlock";

export type TravelPin = {
  id: string;
  lat: number;
  lng: number;
  /** Where the pin goes when clicked; none in the editor. */
  href?: string;
  title: string;
  location: string | null;
  dates: string | null;
  cover?: PublicPhoto | null;
  locked?: boolean;
};

type Shapes = { land: string; borders: string };

// One fetch per page load, shared by every map on the page.
let shapesPromise: Promise<Shapes> | null = null;
const loadShapes = () =>
  (shapesPromise ??= fetch("/travel/world.json").then((r) => {
    if (!r.ok) throw new Error("map failed to load");
    return r.json();
  }));

const MAX_ZOOM = 24;

/**
 * The Travel map: a still world map (colours from the --map-* variables in globals.css) with
 * pins on it. Zoom with the buttons, Ctrl/⌘ + scroll, a trackpad pinch, two fingers on a
 * phone, or a double-click; drag to pan once zoomed. A plain scroll or one-finger swipe at
 * full view still scrolls the page.
 *
 * Pins: hovering (or focusing) one shows its card; clicking opens its album. On a touch
 * screen the first tap shows the card and a second tap opens it.
 *
 * `onPick` turns it into the editor's map: a click drops the pin there instead.
 */
export function TravelMap({
  pins,
  onPick,
  focus,
  className = "",
}: {
  pins: TravelPin[];
  onPick?: (lat: number, lng: number) => void;
  /** Zoom to this spot whenever it changes (e.g. after a place search). */
  focus?: { lat: number; lng: number; zoom: number } | null;
  className?: string;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const zoomRef = useRef<ZoomBehavior<HTMLDivElement, unknown> | null>(null);
  // The zoom transform, in screen pixels relative to the map box.
  const [t, setT] = useState<ZoomTransform>(zoomIdentity);
  const [width, setWidth] = useState(0);
  const [shapes, setShapes] = useState<Shapes | null>(null);
  const [failed, setFailed] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const [hint, setHint] = useState(false);
  const lastPointer = useRef<string>("mouse");
  const editing = !!onPick;

  useEffect(() => {
    loadShapes().then(setShapes, () => setFailed(true));
  }, []);

  // Zoom and pan. d3-zoom listens on the whole map box (so a gesture over a pin works too)
  // and works in its pixels; the land is drawn in map units, scaled by width / MAP_WIDTH.
  const kRef = useRef(1);
  useEffect(() => {
    const box = boxRef.current!;
    let hintTimer: ReturnType<typeof setTimeout> | undefined;
    const z = d3zoom<HTMLDivElement, unknown>()
      .scaleExtent([1, MAX_ZOOM])
      .filter((event: Event) => {
        if ((event.target as Element).closest?.("[data-map-controls]")) return false;
        if (event.type === "wheel") {
          const w = event as WheelEvent;
          if (w.ctrlKey || w.metaKey) return true;
          // A plain scroll keeps scrolling the page; say how to zoom instead.
          setHint(true);
          clearTimeout(hintTimer);
          hintTimer = setTimeout(() => setHint(false), 1500);
          return false;
        }
        // At full view one finger scrolls the page; two fingers (or any, once zoomed) move the map.
        if (event.type === "touchstart") return (event as TouchEvent).touches.length > 1 || kRef.current > 1;
        if (event.type === "dblclick") return !editing;
        return !(event as MouseEvent).button;
      })
      .wheelDelta((e: WheelEvent) => -e.deltaY * (e.deltaMode === 1 ? 0.05 : e.deltaMode ? 1 : 0.004))
      .on("zoom", (e: { transform: ZoomTransform }) => {
        kRef.current = e.transform.k;
        box.style.touchAction = e.transform.k > 1 ? "none" : "pan-y";
        setT(e.transform);
      });

    // Keep panning inside the map, and keep the view on the same place when the box resizes.
    let w = box.clientWidth;
    const fit = () => {
      const w2 = box.clientWidth, h2 = box.clientHeight;
      z.translateExtent([[0, 0], [w2, h2]]);
      if (w && w2 && w2 !== w) {
        const cur = zoomTransform(box);
        z.transform(select(box), zoomIdentity.translate((cur.x * w2) / w, (cur.y * w2) / w).scale(cur.k));
      }
      w = w2;
      setWidth(w2);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(box);

    select(box).call(z);
    box.style.touchAction = "pan-y";
    zoomRef.current = z;
    return () => {
      clearTimeout(hintTimer);
      ro.disconnect();
      select(box).on(".zoom", null);
    };
  }, [editing]);

  const s = width / MAP_WIDTH || 1; // pixels per map unit

  // Fly to `focus` when it changes.
  const focusKey = focus ? `${focus.lat},${focus.lng},${focus.zoom}` : "";
  useEffect(() => {
    const box = boxRef.current!;
    if (!focus || !zoomRef.current || !width) return;
    const [x, y] = toMapPoint(focus.lat, focus.lng);
    const k = Math.min(MAX_ZOOM, Math.max(1, focus.zoom));
    select(box)
      .transition()
      .duration(600)
      .call(zoomRef.current.transform, zoomIdentity.translate(box.clientWidth / 2 - x * s * k, box.clientHeight / 2 - y * s * k).scale(k));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusKey, width > 0]);

  const zoomBy = (factor: number) => {
    if (zoomRef.current) select(boxRef.current!).transition().duration(250).call(zoomRef.current.scaleBy, factor);
  };
  const reset = () => {
    if (zoomRef.current) select(boxRef.current!).transition().duration(400).call(zoomRef.current.transform, zoomIdentity);
  };

  function onMapClick(e: React.MouseEvent<SVGSVGElement>) {
    if (!onPick) {
      setActive(null);
      return;
    }
    const [x, y] = t.invert(pointer(e.nativeEvent, boxRef.current));
    const ll = fromMapPoint(x / s, y / s);
    if (ll) onPick(ll.lat, ll.lng);
  }

  // Pins in screen position, lower ones drawn on top so overlapping pins stack naturally.
  const placed = useMemo(
    () =>
      pins
        .map((p) => {
          const [x, y] = toMapPoint(p.lat, p.lng);
          return { pin: p, left: ((x * t.k + t.x / s) / MAP_WIDTH) * 100, top: ((y * t.k + t.y / s) / MAP_HEIGHT) * 100 };
        })
        .sort((a, b) => a.top - b.top),
    [pins, t, s],
  );
  const activePlaced = placed.find((p) => p.pin.id === active);

  return (
    <div
      ref={boxRef}
      className={`relative overflow-hidden rounded-xl bg-[var(--map-water)] ${className}`}
      style={{ aspectRatio: `${MAP_WIDTH} / ${MAP_HEIGHT}` }}
    >
      <svg
        viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
        className={`absolute inset-0 h-full w-full select-none ${editing ? "cursor-crosshair" : t.k > 1 ? "cursor-grab active:cursor-grabbing" : ""}`}
        role="img"
        aria-label={editing ? "World map: click to place the pin" : "World map of trips"}
        onClick={onMapClick}
      >
        <g transform={`translate(${t.x / s},${t.y / s}) scale(${t.k})`}>
          {shapes && (
            <>
              <path d={shapes.land} fill="var(--map-land)" />
              <path d={shapes.borders} fill="none" stroke="var(--map-border)" strokeWidth={0.6} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
            </>
          )}
        </g>
      </svg>

      {!shapes && (
        <div className="absolute inset-0 flex items-center justify-center text-sm text-neutral-500">
          {failed ? "The map didn't load." : <span className="h-full w-full animate-pulse bg-[var(--map-land)] opacity-20" />}
        </div>
      )}

      {/* Pins */}
      <div className="pointer-events-none absolute inset-0">
        {placed.map(({ pin, left, top }) => {
          if (left < -2 || left > 102 || top < -2 || top > 102) return null;
          const isActive = active === pin.id;
          const dot = (
            <span
              className={`block h-3.5 w-3.5 rounded-full border-2 border-[var(--map-pin-ring)] bg-[var(--map-pin)] shadow-[0_1px_4px_rgb(0_0_0/0.5)] transition-transform duration-200 ${
                isActive ? "scale-[1.35]" : "group-hover:scale-[1.35]"
              }`}
            />
          );
          // Rounded: server and browser maths can differ in the last digit, which breaks hydration.
          const style = { left: `${left.toFixed(3)}%`, top: `${top.toFixed(3)}%` };
          const common = {
            className: "group pointer-events-auto absolute -ml-3.5 -mt-3.5 flex h-7 w-7 items-center justify-center rounded-full",
            style,
            onPointerDown: (e: React.PointerEvent) => { lastPointer.current = e.pointerType; },
            // Hover and focus show the card only for a real mouse and the keyboard: a tap also
            // fires (emulated) mouse and focus events, and those would skip the "first tap
            // shows the card" step.
            onPointerEnter: (e: React.PointerEvent) => {
              if (e.pointerType !== "mouse") return;
              lastPointer.current = "mouse";
              setActive(pin.id);
            },
            onPointerLeave: (e: React.PointerEvent) => {
              if (e.pointerType === "mouse") setActive((a) => (a === pin.id ? null : a));
            },
            onFocus: (e: React.FocusEvent) => {
              if (e.currentTarget.matches(":focus-visible")) setActive(pin.id);
            },
            onBlur: () => {
              if (lastPointer.current === "mouse") setActive((a) => (a === pin.id ? null : a));
            },
          };
          const label = [pin.title, pin.location, pin.dates].filter(Boolean).join(", ");
          return pin.href ? (
            <Link
              key={pin.id}
              href={pin.href}
              {...common}
              aria-label={label}
              onClick={(e) => {
                // Touch: the first tap shows the card, the second opens the album.
                if (lastPointer.current !== "mouse" && active !== pin.id) {
                  e.preventDefault();
                  setActive(pin.id);
                }
              }}
            >
              {dot}
            </Link>
          ) : (
            <span key={pin.id} {...common} aria-label={label} style={{ ...style, pointerEvents: "none" }}>
              {dot}
            </span>
          );
        })}

        {activePlaced && <PinCard {...activePlaced} touch={lastPointer.current !== "mouse"} />}
      </div>

      {/* Zoom controls */}
      <div data-map-controls className="absolute right-3 bottom-3 flex flex-col overflow-hidden rounded-lg border border-neutral-700/60 bg-neutral-950/80 text-neutral-300 backdrop-blur">
        <ZoomButton label="Zoom in" onClick={() => zoomBy(2)}>+</ZoomButton>
        <ZoomButton label="Zoom out" onClick={() => zoomBy(0.5)} disabled={t.k <= 1}>−</ZoomButton>
        <ZoomButton label="Show the whole world" onClick={reset} disabled={t.k <= 1}>
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
            <circle cx="12" cy="12" r="8.5" />
            <path d="M3.5 12h17M12 3.5c2.5 2.6 2.5 14.4 0 17M12 3.5c-2.5 2.6-2.5 14.4 0 17" />
          </svg>
        </ZoomButton>
      </div>

      <div
        aria-hidden
        className={`pointer-events-none absolute inset-x-0 top-3 mx-auto w-fit rounded-full bg-neutral-950/85 px-3 py-1 text-xs text-neutral-300 transition-opacity ${hint ? "opacity-100" : "opacity-0"}`}
      >
        Hold Ctrl (⌘ on a Mac) and scroll to zoom
      </div>
    </div>
  );
}

function ZoomButton({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className="flex h-8 w-8 items-center justify-center text-lg leading-none hover:bg-neutral-800 hover:text-white disabled:opacity-35 disabled:hover:bg-transparent [&+&]:border-t [&+&]:border-neutral-700/60"
    >
      {children}
    </button>
  );
}

/** The card above (or below, near the top edge) a hovered pin: cover, title, place, dates. */
function PinCard({ pin, left, top, touch }: { pin: TravelPin; left: number; top: number; touch: boolean }) {
  const below = top < 45;
  const shiftX = left < 18 ? "-1.25rem" : left > 82 ? "calc(-100% + 1.25rem)" : "-50%";
  const body = (
    <>
      {pin.cover ? (
        <PhotoImage photo={pin.cover} sizes="240px" className="aspect-[3/2] w-full object-cover" />
      ) : pin.locked ? (
        <div className="keep-palette flex aspect-[3/2] items-center justify-center bg-gradient-to-br from-terracotta to-clay">
          <LockIcon className="h-8 w-8 text-white/75" />
        </div>
      ) : null}
      <div className="space-y-0.5 px-3 py-2.5">
        <p className="font-serif text-base leading-tight text-white">{pin.title}</p>
        {pin.location && <p className="text-xs text-neutral-300">{pin.location}</p>}
        {pin.dates && <p className="text-xs text-neutral-500">{pin.dates}</p>}
        {touch && pin.href && <p className="pt-1 text-xs font-semibold text-accent">Open album →</p>}
      </div>
    </>
  );
  const cls = "absolute z-10 w-60 overflow-hidden rounded-lg border border-neutral-700/70 bg-neutral-950 shadow-2xl";
  const style = {
    left: `${left}%`,
    top: `${top}%`,
    transform: `translate(${shiftX}, ${below ? "1.1rem" : "calc(-100% - 1.1rem)"})`,
  };
  // On touch the card itself is the way in; with a mouse it's just a label, so it never blocks the map.
  return touch && pin.href ? (
    <Link href={pin.href} className={`${cls} pointer-events-auto`} style={style}>{body}</Link>
  ) : (
    <div className={`${cls} pointer-events-none`} style={style} role="tooltip">{body}</div>
  );
}
