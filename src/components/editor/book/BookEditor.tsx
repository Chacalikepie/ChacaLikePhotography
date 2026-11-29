"use client";

import {
  DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useEffect, useMemo, useState } from "react";
import { autoPages, convertToBook, isPage, makePage, photosNotOnPages } from "@/lib/albums/book";
import { photoIdsInOrder, reorderSubset } from "@/lib/albums/blocks";
import {
  PAGE_TEMPLATES, PAGE_TEMPLATE_INFO, type AlbumBlock, type AlbumState, type BlockData, type LayoutOptions,
  type PageTemplate, type PhotoMap,
} from "@/lib/albums/types";
import { BookPage, type Paper } from "@/components/book/BookPage";
import { PagePanel } from "./PagePanel";

type Props = {
  album: AlbumState;
  photos: PhotoMap;
  takenAtById: Record<string, string>;
  setBlocks: (fn: (b: AlbumBlock[]) => AlbumBlock[]) => void;
  setOptions: (o: Partial<LayoutOptions>) => void;
};

/** Editor for Story albums: a list of pages, each with its own template. */
export function BookEditor({ album, photos, takenAtById, setBlocks, setOptions }: Props) {
  const pages = album.blocks.filter(isPage);
  const paper: Paper = album.layoutOptions.paper ?? "light";
  const [selectedId, setSelectedId] = useState<string | null>(pages[0]?.id ?? null);
  const [adding, setAdding] = useState(false);
  const [confirmAuto, setConfirmAuto] = useState(false);

  // First time in Story: build pages from the album's photos (or its old scrolling story).
  useEffect(() => {
    if (!pages.length) setBlocks((b) => convertToBook(b, takenAtById, album.coverPhotoId));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pages.length === 0]);

  // Keep a valid page selected.
  const selected = pages.find((p) => p.id === selectedId) ?? pages[0] ?? null;
  const selectedIndex = selected ? pages.indexOf(selected) : -1;

  const pool = useMemo(
    () => photoIdsInOrder(album.blocks).map((id) => photos[id]).filter(Boolean),
    [album.blocks, photos],
  );
  const missing = useMemo(() => photosNotOnPages(album.blocks), [album.blocks]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const updatePage = (id: string, fn: (p: AlbumBlock) => AlbumBlock) =>
    setBlocks((b) => b.map((x) => (x.id === id ? fn(x) : x)));
  const patchData = (id: string, data: Partial<BlockData>) =>
    updatePage(id, (p) => ({ ...p, data: { ...p.data, ...data } }));

  /** Insert pages right after the selected page (or at the end). */
  function insertPages(newPages: AlbumBlock[]) {
    setBlocks((b) => {
      const at = selected ? b.findIndex((x) => x.id === selected.id) + 1 : b.length;
      return [...b.slice(0, at), ...newPages, ...b.slice(at)];
    });
    setSelectedId(newPages[0]?.id ?? null);
  }

  function addPage(template: PageTemplate) {
    const data: Omit<BlockData, "template"> =
      template === "GRID" ? { photoIds: [], cells: [] }
      : template === "MAP" ? { markers: [] }
      : template === "FULL" ? { photoIds: [], fit: "cover" }
      : { photoIds: [] };
    insertPages([makePage(template, data)]);
    setAdding(false);
  }

  function removePage(id: string) {
    const i = pages.findIndex((p) => p.id === id);
    setBlocks((b) => b.filter((x) => x.id !== id));
    setSelectedId(pages[i + 1]?.id ?? pages[i - 1]?.id ?? null);
  }

  function duplicatePage(page: AlbumBlock) {
    insertPages([makePage(page.data.template ?? "TEXT", {
      ...page.data,
      cells: page.data.cells?.map((c) => ({ ...c, id: globalThis.crypto.randomUUID() })),
    })]);
  }

  function movePage(id: string, dir: -1 | 1) {
    const i = pages.findIndex((p) => p.id === id);
    const target = pages[i + dir];
    if (target) setBlocks((b) => reorderSubset(b, isPage, id, target.id));
  }

  function autoLayout() {
    setBlocks((b) => [
      ...b.filter((x) => !isPage(x)),
      ...autoPages(photoIdsInOrder(b), takenAtById, { coverPhotoId: album.coverPhotoId }),
    ]);
    setConfirmAuto(false);
    setSelectedId(null);
  }

  function onDragEnd(e: DragEndEvent) {
    if (e.over && e.active.id !== e.over.id) setBlocks((b) => reorderSubset(b, isPage, String(e.active.id), String(e.over!.id)));
  }

  return (
    <div className="space-y-4">
      {/* Book-wide controls */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
        <span className="text-neutral-400">{pages.length} page{pages.length === 1 ? "" : "s"}</span>
        <label className="flex items-center gap-2">
          <span className="text-neutral-400">Paper</span>
          <select value={paper} onChange={(e) => setOptions({ paper: e.target.value as Paper })} className="rounded border border-neutral-700 bg-neutral-900 px-2 py-1">
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </label>
        {confirmAuto ? (
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-amber-300">Replace all {pages.length} pages with an automatic layout by day?</span>
            <button onClick={autoLayout} className="rounded bg-white px-2 py-1 font-medium text-black">Replace</button>
            <button onClick={() => setConfirmAuto(false)} className="text-neutral-400">Cancel</button>
          </span>
        ) : (
          <button onClick={() => setConfirmAuto(true)} className="rounded border border-neutral-700 px-3 py-1 hover:border-neutral-500">
            Auto-layout pages
          </button>
        )}
        {missing.length > 0 && (
          <span className="flex items-center gap-2 text-amber-300">
            {missing.length} photo{missing.length === 1 ? " isn't" : "s aren't"} on any page.
            <button
              onClick={() => insertPages(autoPages(missing, takenAtById, { cover: false }))}
              className="rounded border border-amber-700 px-2 py-0.5 hover:border-amber-500"
            >
              Add as pages
            </button>
          </span>
        )}
      </div>

      <div className="flex flex-col gap-6 lg:flex-row">
        {/* Page list */}
        <aside className="lg:w-52 lg:shrink-0">
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
            <SortableContext items={pages.map((p) => p.id)} strategy={verticalListSortingStrategy}>
              <ol className="flex gap-3 overflow-x-auto pb-2 lg:max-h-[75vh] lg:flex-col lg:overflow-y-auto lg:overflow-x-visible lg:pr-1">
                {pages.map((p, i) => (
                  <PageThumb
                    key={p.id}
                    page={p}
                    index={i}
                    selected={p.id === selected?.id}
                    onSelect={() => setSelectedId(p.id)}
                    photos={photos}
                    album={album}
                    paper={paper}
                  />
                ))}
              </ol>
            </SortableContext>
          </DndContext>

          <div className="relative mt-3">
            <button onClick={() => setAdding((a) => !a)} className="w-full rounded border border-dashed border-neutral-700 py-2 text-sm text-neutral-300 hover:border-neutral-500">
              + Add page
            </button>
            {adding && (
              <div className="absolute z-20 mt-1 w-64 rounded-lg border border-neutral-700 bg-neutral-900 p-1 shadow-xl">
                {PAGE_TEMPLATES.map((t) => (
                  <button key={t} onClick={() => addPage(t)} className="block w-full rounded px-3 py-2 text-left text-sm hover:bg-neutral-800">
                    <span className="font-medium">{PAGE_TEMPLATE_INFO[t].label}</span>
                    <span className="block text-xs text-neutral-400">{PAGE_TEMPLATE_INFO[t].description}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </aside>

        {/* Selected page */}
        <section className="min-w-0 flex-1">
          {selected ? (
            <PagePanel
              key={selected.id}
              page={selected}
              index={selectedIndex}
              count={pages.length}
              photos={photos}
              pool={pool}
              album={album}
              paper={paper}
              onChange={(data) => patchData(selected.id, data)}
              onReplace={(page) => updatePage(selected.id, () => page)}
              onDuplicate={() => duplicatePage(selected)}
              onDelete={() => removePage(selected.id)}
              onMove={(dir) => movePage(selected.id, dir)}
            />
          ) : (
            <p className="rounded-xl border border-dashed border-neutral-700 p-10 text-center text-neutral-400">No pages yet. Add one, or add photos to the album.</p>
          )}
        </section>
      </div>
    </div>
  );
}

function PageThumb({
  page, index, selected, onSelect, photos, album, paper,
}: {
  page: AlbumBlock;
  index: number;
  selected: boolean;
  onSelect: () => void;
  photos: PhotoMap;
  album: AlbumState;
  paper: Paper;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: page.id });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, zIndex: isDragging ? 10 : undefined }}
      className="w-40 shrink-0 lg:w-full"
    >
      <button
        onClick={onSelect}
        {...attributes}
        {...listeners}
        className={`block w-full cursor-grab touch-none rounded p-1 text-left active:cursor-grabbing ${selected ? "bg-neutral-800 ring-2 ring-white" : "hover:bg-neutral-900"}`}
        aria-label={`Page ${index + 1}: ${PAGE_TEMPLATE_INFO[page.data.template ?? "TEXT"].label}`}
      >
        <div className="pointer-events-none aspect-[3/2] overflow-hidden rounded-sm">
          <BookPage page={page} photos={photos} album={album} paper={paper} mode="thumb" />
        </div>
        <div className="mt-1 flex justify-between text-xs text-neutral-400">
          <span>{index + 1}</span>
          <span>{PAGE_TEMPLATE_INFO[page.data.template ?? "TEXT"].label}</span>
        </div>
      </button>
    </li>
  );
}
