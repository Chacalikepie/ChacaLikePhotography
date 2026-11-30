"use client";

import { useState } from "react";
import { changeTemplate, pagePhotoIds, syncCells } from "@/lib/albums/book";
import type { Focus } from "@/lib/albums/focus";
import {
  PAGE_TEMPLATES, PAGE_TEMPLATE_INFO, type AlbumBlock, type AlbumState, type BlockData, type PhotoMap,
} from "@/lib/albums/types";
import type { PublicPhoto } from "@/lib/photos/types";
import { BookPage, type Paper } from "@/components/book/BookPage";
import { PAGE_PREVIEW_STYLE } from "@/components/book/previewSize";
import { PhotoImage } from "@/components/gallery/PhotoImage";
import { MapBlockEditor } from "../MapBlockEditor";
import { PageGridEditor } from "./PageGridEditor";
import { PagePhotoPicker } from "./PagePhotoPicker";

const TEXT_TEMPLATES = new Set(["SPLIT", "SPLIT_REVERSE", "TEXT", "COVER"]);
const DAY_TEMPLATES = new Set(["SPLIT", "SPLIT_REVERSE", "TEXT", "MAP"]);

export function PagePanel({
  page, index, count, photos, pool, album, paper, onChange, onReplace, onDuplicate, onDelete, onMove,
}: {
  page: AlbumBlock;
  index: number;
  count: number;
  photos: PhotoMap;
  pool: PublicPhoto[];
  album: AlbumState;
  paper: Paper;
  onChange: (data: Partial<BlockData>) => void;
  onReplace: (page: AlbumBlock) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onMove: (dir: -1 | 1) => void;
}) {
  const t = page.data.template ?? "TEXT";
  const info = PAGE_TEMPLATE_INFO[t];
  const [picking, setPicking] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  // Grid pages: arrange the boxes, or drag photos within their boxes.
  const [gridMode, setGridMode] = useState<"arrange" | "position">("arrange");
  const chosen = pagePhotoIds(page).slice(0, Math.max(info.maxPhotos, 0));
  const input = "w-full rounded border border-neutral-700 bg-neutral-900 px-3 py-2";

  function setPhotos(ids: string[]) {
    // Forget crop positions of photos that left the page.
    const focus = page.data.focus && Object.fromEntries(Object.entries(page.data.focus).filter(([id]) => ids.includes(id)));
    const keep = focus && Object.keys(focus).length ? focus : undefined;
    onChange(t === "GRID" ? { photoIds: ids, cells: syncCells(page.data.cells, ids), focus: keep } : { photoIds: ids, focus: keep });
  }

  /** Where a photo sits in its frame on this page (null: back to centred). */
  function setFocus(photoId: string, f: Focus | null) {
    const next = { ...page.data.focus };
    if (f) next[photoId] = f;
    else delete next[photoId];
    onChange({ focus: Object.keys(next).length ? next : undefined });
  }
  const hasMovable = chosen.length > 0 && !(t === "FULL" && page.data.fit === "contain");

  return (
    <div className="space-y-5">
      {/* Page actions */}
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <h2 className="mr-auto font-medium">Page {index + 1} of {count}</h2>
        <button onClick={() => onMove(-1)} disabled={index === 0} className="text-neutral-400 hover:text-white disabled:opacity-30">↑ Move up</button>
        <button onClick={() => onMove(1)} disabled={index === count - 1} className="text-neutral-400 hover:text-white disabled:opacity-30">↓ Move down</button>
        <button onClick={onDuplicate} className="text-neutral-400 hover:text-white">Duplicate</button>
        {confirmDelete ? (
          <span className="flex items-center gap-2">
            <button onClick={onDelete} className="rounded bg-red-600 px-2 py-0.5 font-medium">Delete page</button>
            <button onClick={() => setConfirmDelete(false)} className="text-neutral-400">Cancel</button>
          </span>
        ) : (
          <button onClick={() => setConfirmDelete(true)} className="text-red-400 hover:text-red-300">Delete</button>
        )}
      </div>

      {/* Template */}
      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Page template">
        {PAGE_TEMPLATES.map((tpl) => (
          <button
            key={tpl}
            role="radio"
            aria-checked={tpl === t}
            onClick={() => tpl !== t && onReplace(changeTemplate(page, tpl))}
            title={PAGE_TEMPLATE_INFO[tpl].description}
            className={`rounded-full border px-3 py-1 text-sm ${tpl === t ? "border-white bg-white text-black" : "border-neutral-700 hover:border-neutral-500"}`}
          >
            {PAGE_TEMPLATE_INFO[tpl].label}
          </button>
        ))}
      </div>

      {/* Preview. Drag a photo to choose what part of it shows; the grid template's boxes are
          arranged directly on the page, with a switch to position the photos inside them. */}
      {t === "GRID" && (
        <div className="mx-auto flex items-center gap-1 text-sm" style={PAGE_PREVIEW_STYLE} role="radiogroup" aria-label="Grid editing">
          {([["arrange", "Arrange boxes"], ["position", "Position photos"]] as const).map(([m, label]) => (
            <button
              key={m}
              role="radio"
              aria-checked={gridMode === m}
              onClick={() => setGridMode(m)}
              className={`rounded px-2 py-1 ${gridMode === m ? "bg-white text-black" : "border border-neutral-700 hover:border-neutral-500"}`}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      {t === "GRID" && gridMode === "arrange" ? (
        <PageGridEditor
          cells={page.data.cells ?? []}
          photos={photos}
          focus={page.data.focus}
          paper={paper}
          onChange={(cells) => onChange({ cells, photoIds: cells.flatMap((c) => (c.photoId ? [c.photoId] : [])) })}
        />
      ) : (
        <div className="mx-auto space-y-1" style={PAGE_PREVIEW_STYLE}>
          <div className="aspect-[3/2] overflow-hidden rounded-sm shadow-2xl shadow-black/50">
            <BookPage page={page} photos={photos} album={album} paper={paper} mode="web" onFocusChange={setFocus} />
          </div>
          {hasMovable && (
            <p className="text-xs text-neutral-500">
              Drag a photo to choose what part of it shows in its frame (arrow keys nudge it). Double-click to centre it again.
            </p>
          )}
        </div>
      )}

      <div className="mx-auto max-w-3xl space-y-4 text-sm">
        {/* Photos */}
        {info.maxPhotos > 0 && (
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <span className="text-neutral-400">
                {info.maxPhotos === 1 ? "Photo" : `Photos (${chosen.length} of up to ${info.maxPhotos})`}
                {t === "COVER" && !chosen.length && " (uses the album cover)"}
              </span>
              <button onClick={() => setPicking(true)} disabled={!pool.length} className="rounded border border-neutral-700 px-3 py-1 hover:border-neutral-500 disabled:opacity-40">
                {chosen.length ? "Change" : "Choose"}
              </button>
              {!pool.length && <span className="text-neutral-500">Add photos to the album first.</span>}
            </div>
            {chosen.length > 1 && (
              <div className="flex flex-wrap gap-2">
                {chosen.map((id, i) =>
                  photos[id] ? (
                    <div key={id} className="group relative">
                      <PhotoImage photo={photos[id]} sizes="96px" className="h-16 w-24 rounded object-cover" />
                      <div className="absolute inset-x-0 bottom-0 flex justify-between opacity-0 transition group-hover:opacity-100">
                        <button disabled={i === 0} onClick={() => setPhotos(swap(chosen, i, i - 1))} className="rounded bg-black/70 px-1 text-xs disabled:opacity-0" aria-label="Move earlier">←</button>
                        <button onClick={() => setPhotos(chosen.filter((x) => x !== id))} className="rounded bg-black/70 px-1 text-xs" aria-label="Remove from page">✕</button>
                        <button disabled={i === chosen.length - 1} onClick={() => setPhotos(swap(chosen, i, i + 1))} className="rounded bg-black/70 px-1 text-xs disabled:opacity-0" aria-label="Move later">→</button>
                      </div>
                    </div>
                  ) : null,
                )}
              </div>
            )}
          </div>
        )}

        {t === "FULL" && (
          <div className="flex items-center gap-2">
            <span className="text-neutral-400">Fit</span>
            {(["cover", "contain"] as const).map((f) => (
              <button
                key={f}
                onClick={() => onChange({ fit: f })}
                className={`rounded px-2 py-1 ${(page.data.fit ?? "cover") === f ? "bg-white text-black" : "border border-neutral-700"}`}
              >
                {f === "cover" ? "Fill the page" : "Show whole photo"}
              </button>
            ))}
          </div>
        )}

        {/* Day marker */}
        {DAY_TEMPLATES.has(t) && (
          <div className="flex flex-wrap gap-2">
            <label className="min-w-40 flex-1 space-y-1">
              <span className="block text-neutral-400">Day marker <span className="text-neutral-600">(optional)</span></span>
              <input
                value={page.data.label ?? ""}
                // The date is part of the marker, so clearing the marker clears the date too.
                onChange={(e) => onChange(e.target.value ? { label: e.target.value } : { label: "", date: undefined })}
                placeholder="e.g. Day 2 (leave empty for no marker or date)"
                className={input}
              />
            </label>
            {page.data.label && (
              <label className="space-y-1">
                <span className="block text-neutral-400">Date <span className="text-neutral-600">(optional)</span></span>
                <input type="date" value={page.data.date ?? ""} onChange={(e) => onChange({ date: e.target.value || undefined })} className={input} />
              </label>
            )}
          </div>
        )}

        {/* Heading + body */}
        {(TEXT_TEMPLATES.has(t) || t === "MAP") && (
          <label className="block space-y-1">
            <span className="text-neutral-400">{t === "COVER" ? "Title" : "Heading"}</span>
            <input
              value={page.data.heading ?? ""}
              onChange={(e) => onChange({ heading: e.target.value })}
              placeholder={t === "COVER" ? album.title : "Heading (optional)"}
              className={`${input} font-serif text-lg`}
            />
          </label>
        )}
        {TEXT_TEMPLATES.has(t) && (
          <label className="block space-y-1">
            <span className="text-neutral-400">{t === "COVER" ? "Subtitle" : "Text"}</span>
            <textarea
              rows={t === "COVER" ? 2 : 8}
              value={page.data.text ?? ""}
              onChange={(e) => onChange({ text: e.target.value })}
              placeholder={t === "COVER" ? album.description ?? "Optional" : "Tell the story… (a blank line starts a new paragraph)"}
              className={input}
            />
          </label>
        )}
        {(t === "FULL" || t === "TILES" || t === "GRID" || t === "MAP") && (
          <label className="block space-y-1">
            <span className="text-neutral-400">Caption</span>
            <input value={page.data.caption ?? ""} onChange={(e) => onChange({ caption: e.target.value })} placeholder="Optional" className={input} />
          </label>
        )}

        {t === "MAP" && <MapBlockEditor data={page.data} onChange={onChange} albumPhotoIds={pool.map((p) => p.id)} />}
      </div>

      {picking && (
        <PagePhotoPicker
          pool={pool}
          selected={chosen}
          max={info.maxPhotos}
          onDone={(ids) => { setPhotos(ids); setPicking(false); }}
          onClose={() => setPicking(false)}
        />
      )}
    </div>
  );
}

function swap<T>(list: T[], i: number, j: number): T[] {
  const out = [...list];
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}
