"use client";

import { useEffect, useRef, useState } from "react";
import { clickSelect, preventShiftTextSelect } from "@/lib/selection";
import type { PhotoMap } from "@/lib/albums/types";
import { PhotoImage } from "@/components/gallery/PhotoImage";

/**
 * Modal for taking several photos out of an album at once, in album order.
 * Works for every layout (including Custom grid and Story, which have no per-photo ✕).
 * The photos stay in the library.
 */
export function RemovePhotos({
  photoIds, photos, coverPhotoId, onRemove, onClose,
}: {
  /** The album's photos, in album order. */
  photoIds: string[];
  photos: PhotoMap;
  coverPhotoId: string | null;
  onRemove: (ids: string[]) => void;
  onClose: () => void;
}) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const shown = photoIds.filter((id) => photos[id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Shift-click selects everything between the last photo clicked and this one.
  const anchor = useRef<string | null>(null);
  const toggle = (id: string, shift: boolean) => {
    // Read the anchor now: React runs the updater later, after it has moved to this photo.
    const from = shift ? anchor.current : null;
    setSelected((s) => clickSelect(s, shown, id, from));
    anchor.current = id;
  };

  const allSelected = shown.length > 0 && selected.size === shown.length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2 sm:p-6" onClick={onClose}>
      <div
        role="dialog" aria-modal aria-label="Remove photos"
        className="flex max-h-full w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-neutral-800 bg-neutral-950"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center gap-3 border-b border-neutral-800 p-4 text-sm">
          <h2 className="mr-auto text-lg font-semibold">Remove photos</h2>
          <button
            onClick={() => setSelected(allSelected ? new Set() : new Set(shown))}
            disabled={!shown.length}
            className="rounded border border-neutral-700 px-3 py-1.5 hover:border-neutral-500 disabled:opacity-40"
          >
            {allSelected ? "Deselect all" : `Select all (${shown.length})`}
          </button>
          {selected.size > 0 && !allSelected && (
            <button onClick={() => setSelected(new Set())} className="px-2 py-1.5 text-neutral-400">Clear</button>
          )}
        </div>

        <div className="min-h-[40vh] flex-1 overflow-y-auto p-4">
          {!shown.length && <p className="text-neutral-500">This album has no photos.</p>}
          <div className="grid grid-cols-[repeat(auto-fill,minmax(110px,1fr))] gap-1.5">
            {shown.map((id) => {
              const isSelected = selected.has(id);
              return (
                <button
                  key={id}
                  onMouseDown={preventShiftTextSelect}
                  onClick={(e) => toggle(id, e.shiftKey)}
                  aria-pressed={isSelected}
                  className={`relative aspect-square overflow-hidden rounded ${isSelected ? "ring-2 ring-red-500" : ""}`}
                >
                  <PhotoImage photo={photos[id]} sizes="120px" className={`h-full w-full object-cover ${isSelected ? "opacity-50" : ""}`} />
                  {isSelected && (
                    <span className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-xs text-white">✕</span>
                  )}
                  {coverPhotoId === id && (
                    <span className="absolute bottom-1 left-1 rounded bg-amber-400 px-1 text-[10px] font-medium text-black">Cover</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-neutral-800 p-4">
          <span className="mr-auto hidden text-xs text-neutral-500 sm:inline">Shift-click to select a range. Photos stay in your library.</span>
          <button onClick={onClose} className="px-3 py-1.5 text-sm text-neutral-400">Cancel</button>
          <button
            disabled={!selected.size}
            onClick={() => onRemove(shown.filter((id) => selected.has(id)))}
            className="rounded bg-red-600 px-4 py-1.5 text-sm font-medium text-white disabled:opacity-40"
          >
            Remove {selected.size || ""} photo{selected.size === 1 ? "" : "s"}
          </button>
        </div>
      </div>
    </div>
  );
}
