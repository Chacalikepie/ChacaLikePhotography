"use client";

import "react-grid-layout/css/styles.css";
import "react-resizable/css/styles.css";
import { useEffect, useRef, useState } from "react";
import GridLayout, { type Layout } from "react-grid-layout";
import { clampCell } from "@/lib/albums/book";
import { objectPosition, type Focus } from "@/lib/albums/focus";
import { newId } from "@/lib/albums/blocks";
import { PAGE_GRID, type PageCell, type PhotoMap } from "@/lib/albums/types";
import type { Paper } from "@/components/book/BookPage";
import { PhotoImage } from "@/components/gallery/PhotoImage";

/**
 * Arrange photos and text boxes on a 12 × 8 page (square cells on the 3:2 page).
 * Boxes can't overlap and stay where you put them.
 */
export function PageGridEditor({
  cells, photos, focus, paper, onChange,
}: {
  cells: PageCell[];
  photos: PhotoMap;
  focus?: Record<string, Focus>;
  paper: Paper;
  onChange: (cells: PageCell[]) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const gap = Math.max(2, Math.round(width * 0.005));

  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);

  const height = width / 1.5;
  const rowHeight = (height - (PAGE_GRID.rows - 1) * gap) / PAGE_GRID.rows;
  const layout: Layout[] = cells.map((c) => ({ i: c.id, x: c.x, y: c.y, w: c.w, h: c.h }));

  function onLayoutChange(next: Layout[]) {
    const byId = new Map(next.map((l) => [l.i, l]));
    const changed = cells.some((c) => {
      const l = byId.get(c.id);
      return l && (l.x !== c.x || l.y !== c.y || l.w !== c.w || l.h !== c.h);
    });
    if (changed) onChange(cells.map((c) => { const l = byId.get(c.id); return l ? clampCell({ ...c, x: l.x, y: l.y, w: l.w, h: l.h }) : c; }));
  }

  /** Put a new text box in the first free spot it fits, else on top of the page's last row. */
  function addText() {
    const taken = new Set(cells.flatMap((c) => Array.from({ length: c.w * c.h }, (_, k) => `${c.x + (k % c.w)},${c.y + Math.floor(k / c.w)}`)));
    const w = 4, h = 2;
    for (let y = 0; y <= PAGE_GRID.rows - h; y++) {
      for (let x = 0; x <= PAGE_GRID.cols - w; x++) {
        let free = true;
        for (let dx = 0; dx < w && free; dx++) for (let dy = 0; dy < h && free; dy++) if (taken.has(`${x + dx},${y + dy}`)) free = false;
        if (free) return onChange([...cells, { id: newId(), photoId: null, text: "", x, y, w, h }]);
      }
    }
    onChange([...cells, { id: newId(), photoId: null, text: "", x: 0, y: PAGE_GRID.rows - 1, w: 3, h: 1 }]);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-2">
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <button onClick={addText} className="rounded border border-neutral-700 px-3 py-1 hover:border-neutral-500">+ Text box</button>
        <span className="text-neutral-500">Drag to move, drag a corner to resize. Choose photos below; use “Position photos” to choose what part of each photo shows.</span>
      </div>
      <div ref={ref} className={`keep-palette relative overflow-hidden rounded-sm shadow-2xl shadow-black/50 ${paper === "dark" ? "bg-neutral-900" : "bg-[#f6f4ef]"}`} style={{ height: height || undefined, aspectRatio: "3 / 2" }}>
        {width > 0 && (
          <GridLayout
            width={width}
            layout={layout}
            cols={PAGE_GRID.cols}
            maxRows={PAGE_GRID.rows}
            rowHeight={rowHeight}
            margin={[gap, gap]}
            containerPadding={[0, 0]}
            compactType={null}
            preventCollision
            isBounded
            onLayoutChange={onLayoutChange}
            draggableCancel="textarea,button"
          >
            {cells.map((c) => (
              <div key={c.id} className="group relative overflow-hidden bg-neutral-700/30">
                {c.photoId && photos[c.photoId] ? (
                  <PhotoImage
                    photo={photos[c.photoId]} sizes="400px" className="pointer-events-none h-full w-full object-cover"
                    style={{ objectPosition: objectPosition(focus?.[c.photoId]), backgroundPosition: objectPosition(focus?.[c.photoId]) }}
                  />
                ) : (
                  <textarea
                    value={c.text ?? ""}
                    onChange={(e) => onChange(cells.map((x) => (x.id === c.id ? { ...x, text: e.target.value } : x)))}
                    placeholder="Write something…"
                    className={`h-full w-full resize-none bg-transparent p-2 text-sm outline-none ${paper === "dark" ? "text-neutral-100" : "text-neutral-900"}`}
                  />
                )}
                <button
                  onClick={() => onChange(cells.filter((x) => x.id !== c.id))}
                  title={c.photoId ? "Remove from this page" : "Delete text box"}
                  className="absolute right-1 top-1 rounded bg-black/70 px-1.5 text-xs text-white opacity-0 transition group-hover:opacity-100"
                >
                  ✕
                </button>
              </div>
            ))}
          </GridLayout>
        )}
      </div>
    </div>
  );
}
