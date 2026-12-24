"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { PublicPhoto } from "@/lib/photos/types";
import { PhotoImage } from "@/components/gallery/PhotoImage";

/** Choose which of the album's photos go on a page (up to the template's limit). */
export function PagePhotoPicker({
  pool, selected, max, onDone, onClose,
}: {
  pool: PublicPhoto[];
  selected: string[];
  max: number;
  onDone: (ids: string[]) => void;
  onClose: () => void;
}) {
  const [chosen, setChosen] = useState<string[]>(selected);
  const scroller = useRef<HTMLDivElement>(null);

  // Open on the page's current photos rather than the top of the album: replacements are
  // usually nearby shots. Centre the earliest of them (tiles are square, so the layout is
  // final before any image loads; scroll the box itself so the page behind doesn't move).
  useLayoutEffect(() => {
    const box = scroller.current;
    const first = pool.find((p) => selected.includes(p.id));
    const tile = first && box?.querySelector<HTMLElement>(`[data-photo-id="${first.id}"]`);
    if (!box || !tile) return;
    const offset = tile.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop;
    box.scrollTop = offset - (box.clientHeight - tile.offsetHeight) / 2;
    // Only when the chooser opens, not as photos are toggled.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function toggle(id: string) {
    if (max === 1) return onDone([id]); // single-photo pages: one click and done
    setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : c.length < max ? [...c, id] : c));
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2 sm:p-6" onClick={onClose}>
      <div
        role="dialog" aria-modal aria-label="Choose photos for this page"
        className="flex max-h-full w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-neutral-800 bg-neutral-950"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-neutral-800 p-4">
          <h2 className="mr-auto text-lg font-semibold">{max === 1 ? "Choose a photo" : `Choose up to ${max} photos`}</h2>
          <span className="text-sm text-neutral-400">From this album</span>
        </div>
        {/* The scrolling box is separate from the grid: a height-limited grid squeezes its rows,
            and the square tiles then overlap. */}
        <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto p-4">
          <div className="grid grid-cols-[repeat(auto-fill,minmax(120px,1fr))] gap-1.5">
            {pool.map((p) => {
              const n = chosen.indexOf(p.id);
              return (
                <button key={p.id} data-photo-id={p.id} onClick={() => toggle(p.id)} className={`relative aspect-square overflow-hidden rounded ${n >= 0 ? "ring-2 ring-white" : ""}`}>
                  <PhotoImage photo={p} sizes="130px" className="h-full w-full object-cover" />
                  {n >= 0 && (
                    <span className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-white text-xs font-medium text-black">
                      {max === 1 ? "✓" : n + 1}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
        {max > 1 && (
          <div className="flex items-center justify-end gap-3 border-t border-neutral-800 p-4 text-sm">
            <span className="mr-auto text-neutral-400">{chosen.length} of {max} chosen. Numbers show the order.</span>
            <button onClick={onClose} className="px-3 py-1.5 text-neutral-400">Cancel</button>
            <button onClick={() => onDone(chosen)} className="rounded bg-white px-4 py-1.5 font-medium text-black">Use these photos</button>
          </div>
        )}
      </div>
    </div>
  );
}
