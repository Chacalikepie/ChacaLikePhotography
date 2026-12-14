"use client";

import {
  DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, rectSortingStrategy, sortableKeyboardCoordinates, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useEffect, useState } from "react";
import { reorderSubset } from "@/lib/albums/blocks";
import type { AlbumBlock, PhotoMap } from "@/lib/albums/types";
import { PhotoImage } from "@/components/gallery/PhotoImage";

const isPhoto = (b: AlbumBlock) => b.type === "PHOTO";

/** Thumbnail size for the Arrange tab, remembered on this computer. */
const SIZE_KEY = "admin.arrangeThumbSize";
const SIZE_MIN = 80;
const SIZE_MAX = 360;
const SIZE_DEFAULT = 140;

/**
 * Drag to reorder the album's photos (used by the preset layouts). Only PHOTO blocks move;
 * story text and other blocks keep their positions, so switching layouts loses nothing.
 */
export function SortablePhotos({
  blocks, photos, coverPhotoId, setBlocks, onRemove, onSetCover,
}: {
  blocks: AlbumBlock[];
  photos: PhotoMap;
  coverPhotoId: string | null;
  setBlocks: (fn: (b: AlbumBlock[]) => AlbumBlock[]) => void;
  onRemove: (photoId: string) => void;
  onSetCover: (photoId: string) => void;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const [size, setSize] = useState(SIZE_DEFAULT);
  // Read the saved size after mount (the server render can't see localStorage).
  useEffect(() => {
    try {
      const saved = Number(localStorage.getItem(SIZE_KEY));
      if (saved >= SIZE_MIN && saved <= SIZE_MAX) setSize(saved);
    } catch { /* private mode: default size */ }
  }, []);
  const changeSize = (n: number) => {
    setSize(n);
    try { localStorage.setItem(SIZE_KEY, String(n)); } catch { /* private mode: just this visit */ }
  };

  const items = blocks.filter((b) => isPhoto(b) && b.photoId && photos[b.photoId]);
  const grouped = blocks.filter((b) => b.type === "PHOTO_GROUP").length;

  function onDragEnd(e: DragEndEvent) {
    if (e.over && e.active.id !== e.over.id) {
      setBlocks((b) => reorderSubset(b, isPhoto, String(e.active.id), String(e.over!.id)));
    }
  }

  if (!items.length) return null;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
        <p className="mr-auto text-neutral-500">
          Drag to reorder. ★ sets the cover.
          {grouped > 0 && " Photos inside Story photo groups are arranged from the Story layout."}
        </p>
        <label className="flex items-center gap-2">
          <span className="text-neutral-400">Thumbnail size</span>
          <input
            type="range" min={SIZE_MIN} max={SIZE_MAX} step={10}
            value={size}
            onChange={(e) => changeSize(Number(e.target.value))}
            aria-label="Thumbnail size"
          />
        </label>
      </div>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={items.map((b) => b.id)} strategy={rectSortingStrategy}>
          <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(min(${size}px, 100%), 1fr))` }}>
            {items.map((b) => (
              <SortableTile
                key={b.id}
                block={b}
                photos={photos}
                size={size}
                isCover={coverPhotoId === b.photoId}
                onRemove={() => onRemove(b.photoId!)}
                onSetCover={() => onSetCover(b.photoId!)}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>
    </div>
  );
}

function SortableTile({
  block, photos, size, isCover, onRemove, onSetCover,
}: {
  block: AlbumBlock;
  photos: PhotoMap;
  size: number;
  isCover: boolean;
  onRemove: () => void;
  onSetCover: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: block.id });
  const photo = photos[block.photoId!];
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, zIndex: isDragging ? 10 : undefined }}
      className={`group relative aspect-square cursor-grab touch-none overflow-hidden rounded bg-neutral-900 active:cursor-grabbing ${isDragging ? "opacity-80 ring-2 ring-white" : ""}`}
      {...attributes}
      {...listeners}
    >
      <PhotoImage photo={photo} sizes={`${Math.round(size * 1.2)}px`} className="pointer-events-none h-full w-full object-cover" />
      <div className="absolute inset-x-0 top-0 flex justify-between p-1 opacity-0 transition group-hover:opacity-100 group-focus-within:opacity-100">
        <button
          onPointerDown={(e) => e.stopPropagation()}
          onClick={onSetCover}
          title="Use as cover"
          className={`rounded bg-black/70 px-1.5 text-sm ${isCover ? "text-amber-300" : "text-white"}`}
        >
          ★
        </button>
        <button onPointerDown={(e) => e.stopPropagation()} onClick={onRemove} title="Remove from album" className="rounded bg-black/70 px-1.5 text-sm">
          ✕
        </button>
      </div>
      {isCover && <span className="absolute bottom-1 left-1 rounded bg-amber-400 px-1 text-[10px] font-medium text-black">Cover</span>}
    </div>
  );
}
