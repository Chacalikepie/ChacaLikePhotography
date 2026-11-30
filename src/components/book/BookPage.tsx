"use client";

import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import { defaultCells } from "@/lib/albums/book";
import { CENTER, dragFocus, nudgeFocus, objectPosition, type Focus } from "@/lib/albums/focus";
import { PAGE_GRID, type AlbumBlock, type AlbumDetails, type PageCell, type PhotoMap } from "@/lib/albums/types";
import { formatDateRange, formatTakenDate } from "@/lib/photos/format";
import type { PublicPhoto } from "@/lib/photos/types";
import { PhotoImage } from "@/components/gallery/PhotoImage";
import { MapView } from "@/components/layouts/MapView";

export type Paper = "light" | "dark";
export type PageMode = "web" | "print" | "thumb";
export type BookAlbum = Partial<Pick<AlbumDetails, "title" | "description" | "location" | "startDate" | "endDate">>;

const PAPER: Record<Paper, { page: string; muted: string; rule: string }> = {
  light: { page: "bg-[#f6f4ef] text-neutral-900", muted: "text-neutral-500", rule: "border-neutral-300" },
  dark: { page: "bg-neutral-900 text-neutral-100", muted: "text-neutral-400", rule: "border-neutral-700" },
};

type Props = {
  page: AlbumBlock;
  photos: PhotoMap;
  album: BookAlbum;
  paper: Paper;
  mode: PageMode;
  onOpen?: (photoId: string) => void;
  /** Editor: makes cropped photos draggable, to choose which part of the photo shows. */
  onFocusChange?: (photoId: string, focus: Focus | null) => void;
};

/**
 * One book page, filling its parent. Every size is relative to the page's own width
 * (container query units), so the page looks the same as a thumbnail, on screen and in print.
 * On tall (phone) pages the side-by-side templates stack.
 */
export function BookPage({ page, photos, album, paper, mode, onOpen, onFocusChange }: Props) {
  const p = PAPER[paper];
  const d = page.data;
  const pick = (ids?: string[]) => (ids ?? []).map((id) => photos[id]).filter((x): x is PublicPhoto => !!x);
  const pagePhotos = pick(d.photoIds);
  const ctx: Ctx = { mode, onOpen, muted: p.muted, focus: d.focus, onFocusChange };

  return (
    // The outer box is the size container; the inner box's cqw units then measure this page
    // (an element's own font-size can't use its own container's units).
    // keep-palette: the page's paper setting decides its colours, not the site theme.
    <div className={`keep-palette relative h-full w-full overflow-hidden ${p.page}`} style={{ containerType: "size" } as CSSProperties}>
    <div
      className="h-full w-full"
      // Base font size scales with the page: 1.45% of the width of the largest 3:2 sheet that
      // fits (so text on a wide, full-window page isn't oversized). Web pages never go below a
      // readable size.
      style={{ fontSize: mode === "web" ? "max(min(1.45cqw, 2.175cqh), 15px)" : "1.45cqw" }}
    >
      {(() => {
        switch (d.template) {
          case "COVER":
            return <Cover photo={pagePhotos[0]} heading={d.heading || album.title} text={d.text || album.description} album={album} ctx={ctx} />;

          case "SPLIT":
          case "SPLIT_REVERSE":
            return (
              // Side by side on landscape pages, stacked on tall (phone) pages: see .book-split in globals.css.
              <div className={`book-split flex h-full flex-col ${d.template === "SPLIT_REVERSE" ? "book-split-reverse" : ""}`}>
                <div className="book-split-photo relative h-[55%] shrink-0">
                  {pagePhotos[0] ? <Photo photo={pagePhotos[0]} fit="cover" ctx={ctx} /> : <EmptySlot muted={p.muted} />}
                </div>
                <div className="book-split-text flex min-h-0 flex-1 flex-col justify-center overflow-auto px-[7%] py-[6%]">
                  <TextBlock label={d.label} date={d.date} heading={d.heading} text={d.text} muted={p.muted} rule={p.rule} placeholder={mode === "thumb"} />
                </div>
              </div>
            );

          case "FULL": {
            const fit = d.fit ?? "cover";
            return (
              <div className={`relative h-full w-full ${fit === "contain" ? "p-[4%]" : ""}`}>
                {pagePhotos[0] ? <Photo photo={pagePhotos[0]} fit={fit} ctx={ctx} /> : <EmptySlot muted={p.muted} />}
                {d.caption && <Caption text={d.caption} overlay={fit === "cover"} muted={p.muted} />}
              </div>
            );
          }

          case "TILES":
          case "GRID": {
            const cells = d.template === "GRID" ? d.cells ?? [] : defaultCells(pagePhotos.map((x) => x.id));
            return (
              <div className="relative flex h-full w-full items-center justify-center">
                <PageGrid cells={cells} photos={photos} ctx={ctx} />
                {d.caption && <Caption text={d.caption} overlay muted={p.muted} />}
              </div>
            );
          }

          case "MAP":
            return (
              <div className="relative h-full w-full">
                {d.lat != null && d.lng != null ? (
                  <MapView lat={d.lat} lng={d.lng} zoom={d.zoom ?? 6} markers={d.markers ?? []} interactive={mode === "web"} />
                ) : (
                  <EmptySlot muted={p.muted} label="Set the map in the editor" />
                )}
                {(d.heading || d.caption || d.label) && (
                  <div className={`absolute left-[3%] top-[4%] z-[500] max-w-[45%] rounded-[0.4em] p-[1.2em] shadow-lg ${p.page}`}>
                    <TextBlock label={d.label} date={d.date} heading={d.heading} text={d.caption} muted={p.muted} rule={p.rule} small />
                  </div>
                )}
              </div>
            );

          case "TEXT":
          default:
            return (
              <div className="flex h-full items-center justify-center overflow-auto px-[12%] py-[8%]">
                <div className="w-full max-w-[42em]">
                  <TextBlock label={d.label} date={d.date} heading={d.heading} text={d.text} muted={p.muted} rule={p.rule} center placeholder={mode === "thumb"} />
                </div>
              </div>
            );
        }
      })()}
    </div>
    </div>
  );
}

type Ctx = {
  mode: PageMode;
  onOpen?: (id: string) => void;
  muted: string;
  focus?: Record<string, Focus>;
  onFocusChange?: Props["onFocusChange"];
};

function Photo({ photo, fit, ctx }: { photo: PublicPhoto; fit: "cover" | "contain"; ctx: Ctx }) {
  const focus = fit === "cover" ? ctx.focus?.[photo.id] : undefined;
  if (fit === "cover" && ctx.onFocusChange) {
    return <MovablePhoto photo={photo} focus={focus} onChange={(f) => ctx.onFocusChange!(photo.id, f)} />;
  }
  const pos = objectPosition(focus);
  const img = (
    <PhotoImage
      photo={photo}
      sizes={ctx.mode === "thumb" ? "240px" : ctx.mode === "print" ? "100vw" : "(max-width: 640px) 100vw, 60vw"}
      priority={ctx.mode === "print"}
      className={`h-full w-full ${fit === "cover" ? "object-cover" : "object-contain"}`}
      style={pos ? { objectPosition: pos, backgroundPosition: pos } : undefined}
    />
  );
  if (ctx.mode !== "web" || !ctx.onOpen) return <div className="absolute inset-0">{img}</div>;
  return (
    <button type="button" onClick={() => ctx.onOpen!(photo.id)} className="absolute inset-0 cursor-zoom-in" aria-label={`View ${photo.alt}`}>
      {img}
    </button>
  );
}

/**
 * 12 × 8 grid of photo and text cells. Fills a landscape page whatever its shape (a full-window
 * web page may be wider than 3:2); on a tall phone page it stays a 3:2 band.
 */
function PageGrid({ cells, photos, ctx }: { cells: PageCell[]; photos: PhotoMap; ctx: Ctx }) {
  return (
    <div
      className="grid"
      style={{
        width: "100cqw",
        height: "min(100cqh, 66.667cqw)",
        gridTemplateColumns: `repeat(${PAGE_GRID.cols}, minmax(0, 1fr))`,
        gridTemplateRows: `repeat(${PAGE_GRID.rows}, minmax(0, 1fr))`,
        gap: "0.5cqw",
      }}
    >
      {cells.map((c) => {
        const area = { gridColumn: `${c.x + 1} / span ${c.w}`, gridRow: `${c.y + 1} / span ${c.h}` };
        const photo = c.photoId ? photos[c.photoId] : undefined;
        if (c.photoId && !photo) return null; // hidden or deleted
        return (
          <div key={c.id} style={area} className="relative min-h-0 overflow-hidden">
            {photo ? (
              <Photo photo={photo} fit="cover" ctx={ctx} />
            ) : (
              <div className="flex h-full items-center overflow-hidden p-[0.8em]">
                <Paragraphs text={c.text} />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/**
 * Editor: drag a cropped photo (or use the arrow keys) to choose which part fills its frame;
 * double-click to centre it again. Saves when you let go.
 */
function MovablePhoto({ photo, focus, onChange }: { photo: PublicPhoto; focus?: Focus; onChange: (f: Focus | null) => void }) {
  const [live, setLive] = useState<Focus | null>(null);
  const drag = useRef<{ x: number; y: number; start: Focus; frame: { width: number; height: number } } | null>(null);
  const current = live ?? focus ?? CENTER;
  const pos = objectPosition(current)!;
  // The photo's real shape (the largest variant has it exactly).
  const shape = photo.sources.at(-1) ?? photo;

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`Reposition ${photo.alt}: drag, or use the arrow keys. Double-click to centre.`}
      title="Drag to choose what part of the photo shows · double-click to centre"
      className="group/move absolute inset-0 cursor-grab touch-none select-none outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-400 active:cursor-grabbing"
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.preventDefault(); // no text selection while dragging (focus is set by hand below)
        e.currentTarget.focus();
        e.currentTarget.setPointerCapture(e.pointerId);
        const r = e.currentTarget.getBoundingClientRect();
        drag.current = { x: e.clientX, y: e.clientY, start: current, frame: { width: r.width, height: r.height } };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (d) setLive(dragFocus(d.start, e.clientX - d.x, e.clientY - d.y, d.frame, shape));
      }}
      onPointerUp={() => {
        if (drag.current && live) onChange(live);
        drag.current = null;
        setLive(null);
      }}
      onPointerCancel={() => { drag.current = null; setLive(null); }}
      onDoubleClick={() => onChange(null)}
      onKeyDown={(e) => {
        const next = nudgeFocus(current, e.key, e.shiftKey ? 10 : 2);
        if (!next) return;
        e.preventDefault();
        onChange(next);
      }}
    >
      <PhotoImage
        photo={photo}
        sizes="(max-width: 640px) 100vw, 60vw"
        className="pointer-events-none h-full w-full object-cover"
        style={{ objectPosition: pos, backgroundPosition: pos }}
      />
      <span className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-black/60 px-2 py-0.5 text-[11px] text-white opacity-0 transition group-hover/move:opacity-100">
        ✥ Drag to reposition
      </span>
    </div>
  );
}

function Cover({ photo, heading, text, album, ctx }: { photo?: PublicPhoto; heading?: string | null; text?: string | null; album: BookAlbum; ctx: Ctx }) {
  const meta = [album.location, formatDateRange(album.startDate ?? null, album.endDate ?? null)].filter(Boolean).join(" · ");
  const words = (
    <>
      {meta && <p className="text-[0.8em] uppercase tracking-[0.25em] opacity-80">{meta}</p>}
      <h1 className="mt-[0.3em] font-serif text-[3.6em] leading-[1.05]">{heading || "Untitled"}</h1>
      {text && <p className="mt-[0.8em] max-w-[34em] whitespace-pre-line opacity-90">{text}</p>}
    </>
  );
  if (!photo) return <div className="flex h-full flex-col items-center justify-center px-[10%] text-center">{words}</div>;
  return (
    <div className="relative h-full w-full">
      <Photo photo={photo} fit="cover" ctx={ctx} />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 p-[6%] text-white">{words}</div>
    </div>
  );
}

function TextBlock({
  label, date, heading, text, muted, rule, center, small, placeholder,
}: {
  label?: string; date?: string; heading?: string; text?: string; muted: string; rule: string;
  center?: boolean; small?: boolean; placeholder?: boolean;
}) {
  const empty = !label && !date && !heading && !text;
  return (
    <div className={center ? "text-center" : ""}>
      {/* The date belongs to the day marker: no marker, no date. */}
      {label && (
        <p className={`mb-[1.2em] inline-flex items-baseline gap-[0.8em] border-b pb-[0.4em] text-[0.75em] ${rule}`}>
          <span className="font-semibold uppercase tracking-[0.2em]">{label}</span>
          {date && <span className={muted}>{formatTakenDate(`${date}T00:00:00.000Z`)}</span>}
        </p>
      )}
      {heading && <h2 className={`font-serif leading-tight ${small ? "text-[1.5em]" : "text-[2.3em]"}`}>{heading}</h2>}
      {text && (
        <div className={`${heading ? "mt-[0.9em]" : ""} ${small ? "text-[0.9em]" : ""} leading-relaxed`}>
          <Paragraphs text={text} />
        </div>
      )}
      {empty && placeholder && <div className={`space-y-[0.6em] ${muted}`}><div className="h-[0.5em] w-1/2 rounded bg-current opacity-30" /><div className="h-[0.4em] w-3/4 rounded bg-current opacity-20" /><div className="h-[0.4em] w-2/3 rounded bg-current opacity-20" /></div>}
    </div>
  );
}

function Paragraphs({ text }: { text?: string }) {
  if (!text?.trim()) return null;
  return (
    <div className="space-y-[0.8em]">
      {text.trim().split(/\n{2,}/).map((para, i) => <p key={i} className="whitespace-pre-line">{para}</p>)}
    </div>
  );
}

function Caption({ text, overlay, muted }: { text: string; overlay?: boolean; muted: string }) {
  return overlay ? (
    <p className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-[3%] pb-[2%] pt-[6%] text-[0.85em] text-white">
      {text}
    </p>
  ) : (
    <p className={`absolute inset-x-0 bottom-[1.5%] text-center text-[0.85em] ${muted}`}>{text}</p>
  );
}

function EmptySlot({ muted, label = "No photo" }: { muted: string; label?: ReactNode }) {
  return <div className={`flex h-full w-full items-center justify-center border border-dashed border-current text-[0.9em] opacity-50 ${muted}`}>{label}</div>;
}
