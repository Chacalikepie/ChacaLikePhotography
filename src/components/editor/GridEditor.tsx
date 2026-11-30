"use client";

import "react-grid-layout/css/styles.css";
import "react-resizable/css/styles.css";
import { useEffect, useMemo, useRef, useState } from "react";
import GridLayout, { type Layout } from "react-grid-layout";
import { DEFAULT_GRID_COLUMNS, GRID_BLOCK_TYPES, ensureGridPlacement, makeBlock, gridBottom } from "@/lib/albums/blocks";
import { PAGE_GUIDES, type AlbumBlock, type LayoutOptions, type PageSizeKey, type PhotoMap } from "@/lib/albums/types";
import { PAGE_SIZES, contentBox, gridRowsPerPage } from "@/lib/print/pages";
import { PhotoImage } from "@/components/gallery/PhotoImage";

const PRINT_MARGIN_MM = 12; // matches the export dialog's default margin

/**
 * Drag-and-resize editor for the Custom grid layout. Cells are square, so what you
 * arrange here is what the public page and the PDF show.
 */
export function GridEditor({
  blocks, photos, options, setBlocks, setOptions,
}: {
  blocks: AlbumBlock[];
  photos: PhotoMap;
  options: LayoutOptions;
  setBlocks: (fn: (b: AlbumBlock[]) => AlbumBlock[]) => void;
  setOptions: (o: Partial<LayoutOptions>) => void;
}) {
  const cols = options.gridColumns ?? DEFAULT_GRID_COLUMNS;
  const gap = options.gap ?? 8;
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);

  // Give any new or story-only blocks a grid position the first time the grid is shown.
  useEffect(() => {
    if (blocks.some((b) => GRID_BLOCK_TYPES.includes(b.type) && (b.gridX == null || b.gridY == null || !b.gridW || !b.gridH))) {
      setBlocks((b) => ensureGridPlacement(b, cols));
    }
  }, [blocks, cols, setBlocks]);

  const tiles = blocks.filter(
    (b) => GRID_BLOCK_TYPES.includes(b.type) && b.gridX != null && (b.type !== "PHOTO" || (b.photoId && photos[b.photoId])),
  );
  const layout: Layout[] = tiles.map((b) => ({
    i: b.id, x: b.gridX!, y: b.gridY!, w: b.gridW!, h: b.gridH!, minW: 1, minH: 1,
  }));
  const rowHeight = width ? (width - (cols - 1) * gap) / cols : 0;

  function onLayoutChange(next: Layout[]) {
    const byId = new Map(next.map((l) => [l.i, l]));
    const changed = tiles.some((b) => {
      const l = byId.get(b.id);
      return l && (l.x !== b.gridX || l.y !== b.gridY || l.w !== b.gridW || l.h !== b.gridH);
    });
    if (!changed) return; // react-grid-layout also fires on mount
    setBlocks((all) =>
      all.map((b) => {
        const l = byId.get(b.id);
        return l ? { ...b, gridX: l.x, gridY: l.y, gridW: l.w, gridH: l.h } : b;
      }),
    );
  }

  const addText = (type: "HEADING" | "TEXT") =>
    setBlocks((b) => [
      ...b,
      makeBlock(type, {
        data: { text: type === "HEADING" ? "Heading" : "" },
        gridX: 0, gridY: gridBottom(b), gridW: cols, gridH: type === "HEADING" ? 1 : 2,
      }),
    ]);

  const updateText = (id: string, text: string) =>
    setBlocks((b) => b.map((x) => (x.id === id ? { ...x, data: { ...x.data, text } } : x)));

  // Page guides: where page breaks fall in the PDF for the chosen paper size.
  const rowsPerPage = useMemo(() => {
    if (!options.pageGuide) return null;
    return gridRowsPerPage(contentBox(options.pageGuide, "portrait", PRINT_MARGIN_MM), cols, gap);
  }, [options.pageGuide, cols, gap]);
  const totalRows = Math.max(...layout.map((l) => l.y + l.h), 0);
  const guides = rowsPerPage ? Array.from({ length: Math.floor(totalRows / rowsPerPage) }, (_, i) => (i + 1) * rowsPerPage) : [];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
        <button onClick={() => addText("HEADING")} className="rounded border border-neutral-700 px-3 py-1.5 hover:border-neutral-500">+ Heading</button>
        <button onClick={() => addText("TEXT")} className="rounded border border-neutral-700 px-3 py-1.5 hover:border-neutral-500">+ Text</button>
        <label className="flex items-center gap-2">
          <span className="text-neutral-400">Columns</span>
          <select
            value={cols}
            onChange={(e) => setOptions({ gridColumns: Number(e.target.value) })}
            className="rounded border border-neutral-700 bg-neutral-900 px-2 py-1"
          >
            {[6, 8, 12, 16].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
        <label className="flex items-center gap-2">
          <span className="text-neutral-400">Show page breaks for</span>
          <select
            value={options.pageGuide ?? ""}
            onChange={(e) => setOptions({ pageGuide: (e.target.value || null) as PageSizeKey | null })}
            className="rounded border border-neutral-700 bg-neutral-900 px-2 py-1"
          >
            <option value="">None</option>
            {PAGE_GUIDES.map((k) => <option key={k} value={k}>{PAGE_SIZES[k].label}, portrait</option>)}
          </select>
        </label>
        <span className="text-neutral-500">Drag to move (text by the strip along its top), drag the corner to resize.</span>
      </div>

      <div ref={ref} className="relative rounded-lg border border-neutral-800 bg-neutral-900/40 p-0">
        {width > 0 && (
          <GridLayout
            width={width}
            layout={layout}
            cols={cols}
            rowHeight={rowHeight}
            margin={[gap, gap]}
            containerPadding={[0, 0]}
            onLayoutChange={onLayoutChange}
            draggableCancel="textarea,input,button"
            compactType="vertical"
          >
            {tiles.map((b) => (
              <div key={b.id} className="group relative overflow-hidden rounded bg-neutral-800">
                {b.type === "PHOTO" ? (
                  <PhotoImage photo={photos[b.photoId!]} sizes="400px" className="pointer-events-none h-full w-full object-cover" />
                ) : (
                  // Text tile: the strip along the top is the handle for moving it.
                  <div className="flex h-full flex-col bg-neutral-900">
                    <div
                      className="flex h-5 shrink-0 cursor-move items-center gap-1 bg-white/5 px-1.5 text-[10px] text-neutral-500 transition group-hover:bg-white/10"
                      title="Drag to move"
                      aria-label="Drag to move this text box"
                    >
                      <span aria-hidden>⠿</span>
                      <span className="opacity-0 transition group-hover:opacity-100">Drag to move</span>
                    </div>
                    <textarea
                      value={b.data.text ?? ""}
                      onChange={(e) => updateText(b.id, e.target.value)}
                      placeholder={b.type === "HEADING" ? "Heading" : "Write something…"}
                      className={`min-h-0 w-full flex-1 resize-none bg-transparent px-3 pb-3 outline-none ${b.type === "HEADING" ? "text-2xl font-semibold" : "text-sm"}`}
                    />
                  </div>
                )}
                <button
                  onClick={() => setBlocks((all) => all.filter((x) => x.id !== b.id))}
                  title="Remove from album"
                  className="absolute right-1 top-1 rounded bg-black/70 px-1.5 text-sm opacity-0 transition group-hover:opacity-100"
                >
                  ✕
                </button>
              </div>
            ))}
          </GridLayout>
        )}
        {guides.map((row) => (
          <div
            key={row}
            className="pointer-events-none absolute inset-x-0 border-t-2 border-dashed border-sky-500/70"
            style={{ top: row * (rowHeight + gap) - gap / 2 }}
          >
            <span className="absolute right-1 -top-5 rounded bg-sky-600 px-1.5 text-[10px] text-white">Page break</span>
          </div>
        ))}
      </div>
    </div>
  );
}
