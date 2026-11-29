"use client";

import {
  DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useState } from "react";
import { makeBlock } from "@/lib/albums/blocks";
import type { AlbumBlock, BlockData, BlockType, PhotoMap } from "@/lib/albums/types";
import { PhotoImage } from "@/components/gallery/PhotoImage";
import { MapBlockEditor } from "./MapBlockEditor";

const INSERTABLE: { type: BlockType; label: string; data?: BlockData }[] = [
  { type: "HEADING", label: "Heading", data: { text: "" } },
  { type: "TEXT", label: "Text", data: { text: "" } },
  { type: "DATE_MARKER", label: "Day marker", data: { label: "", date: undefined } },
  { type: "MAP", label: "Map", data: { markers: [] } },
  { type: "DIVIDER", label: "Divider" },
];

const TYPE_LABEL: Record<BlockType, string> = {
  PHOTO: "Photo", PHOTO_GROUP: "Photo group", TEXT: "Text", HEADING: "Heading", MAP: "Map", DIVIDER: "Divider", DATE_MARKER: "Day marker",
};

export function StoryEditor({
  blocks, photos, albumPhotoIds, setBlocks,
}: {
  blocks: AlbumBlock[];
  photos: PhotoMap;
  albumPhotoIds: string[];
  setBlocks: (fn: (b: AlbumBlock[]) => AlbumBlock[]) => void;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const update = (id: string, data: Partial<BlockData>) =>
    setBlocks((b) => b.map((x) => (x.id === id ? { ...x, data: { ...x.data, ...data } } : x)));
  const remove = (id: string) => setBlocks((b) => b.filter((x) => x.id !== id));
  const insertAt = (index: number, type: BlockType, data: BlockData = {}) =>
    setBlocks((b) => [...b.slice(0, index), makeBlock(type, { data }), ...b.slice(index)]);

  /** Merge a photo (or group) with the photo after it into one side-by-side group. */
  const groupWithNext = (index: number) =>
    setBlocks((b) => {
      const a = b[index];
      const next = b[index + 1];
      if (!next || next.type !== "PHOTO" || !next.photoId) return b;
      const ids = a.type === "PHOTO_GROUP" ? [...(a.data.photoIds ?? [])] : [a.photoId!];
      if (ids.length >= 4) return b;
      const group = makeBlock("PHOTO_GROUP", { data: { photoIds: [...ids, next.photoId], caption: a.data.caption } });
      return [...b.slice(0, index), group, ...b.slice(index + 2)];
    });

  const ungroup = (index: number) =>
    setBlocks((b) => {
      const g = b[index];
      const singles = (g.data.photoIds ?? []).map((photoId) => makeBlock("PHOTO", { photoId }));
      return [...b.slice(0, index), ...singles, ...b.slice(index + 1)];
    });

  function onDragEnd(e: DragEndEvent) {
    if (!e.over || e.active.id === e.over.id) return;
    setBlocks((b) => {
      const from = b.findIndex((x) => x.id === e.active.id);
      const to = b.findIndex((x) => x.id === e.over!.id);
      return arrayMove(b, from, to);
    });
  }

  return (
    <div className="mx-auto max-w-3xl">
      <p className="mb-3 text-sm text-neutral-500">
        Drag ⋮⋮ to reorder. Use + between blocks to add text, maps and day markers. &ldquo;Pair with next&rdquo; puts photos side by side.
      </p>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={blocks.map((b) => b.id)} strategy={verticalListSortingStrategy}>
          <InsertBar onInsert={(t, d) => insertAt(0, t, d)} />
          {blocks.map((b, i) => (
            <div key={b.id}>
              <StoryBlockCard
                block={b}
                photos={photos}
                albumPhotoIds={albumPhotoIds}
                canGroup={(b.type === "PHOTO" || b.type === "PHOTO_GROUP") && blocks[i + 1]?.type === "PHOTO"}
                onChange={(d) => update(b.id, d)}
                onRemove={() => remove(b.id)}
                onGroup={() => groupWithNext(i)}
                onUngroup={() => ungroup(i)}
              />
              <InsertBar onInsert={(t, d) => insertAt(i + 1, t, d)} />
            </div>
          ))}
        </SortableContext>
      </DndContext>
    </div>
  );
}

function InsertBar({ onInsert }: { onInsert: (type: BlockType, data?: BlockData) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="group relative flex h-7 items-center justify-center">
      <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-transparent group-hover:border-neutral-800" />
      {open ? (
        <div className="relative z-10 flex flex-wrap gap-1 rounded-lg border border-neutral-700 bg-neutral-900 p-1 text-xs">
          {INSERTABLE.map((it) => (
            <button key={it.type} onClick={() => { onInsert(it.type, it.data); setOpen(false); }} className="rounded px-2 py-1 hover:bg-neutral-700">
              {it.label}
            </button>
          ))}
          <button onClick={() => setOpen(false)} className="px-2 text-neutral-500">✕</button>
        </div>
      ) : (
        <button
          onClick={() => setOpen(true)}
          aria-label="Insert block here"
          className="relative z-10 flex h-6 w-6 items-center justify-center rounded-full border border-neutral-700 bg-neutral-950 text-neutral-400 opacity-40 transition hover:text-white group-hover:opacity-100 focus:opacity-100"
        >
          +
        </button>
      )}
    </div>
  );
}

function StoryBlockCard({
  block: b, photos, albumPhotoIds, canGroup, onChange, onRemove, onGroup, onUngroup,
}: {
  block: AlbumBlock;
  photos: PhotoMap;
  albumPhotoIds: string[];
  canGroup: boolean;
  onChange: (d: Partial<BlockData>) => void;
  onRemove: () => void;
  onGroup: () => void;
  onUngroup: () => void;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: b.id });
  const input = "w-full rounded border border-neutral-700 bg-neutral-900 px-3 py-2";

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, zIndex: isDragging ? 10 : undefined }}
      className={`relative rounded-lg border bg-neutral-950 p-3 ${isDragging ? "border-white" : "border-neutral-800"}`}
    >
      <div className="mb-2 flex items-center gap-2 text-xs text-neutral-500">
        <button ref={setActivatorNodeRef} {...attributes} {...listeners} className="cursor-grab touch-none px-1 text-base leading-none active:cursor-grabbing" aria-label="Drag to reorder">
          ⋮⋮
        </button>
        <span className="uppercase tracking-wide">{TYPE_LABEL[b.type]}</span>
        <div className="ml-auto flex gap-3">
          {canGroup && <button onClick={onGroup} className="hover:text-white">Pair with next</button>}
          {b.type === "PHOTO_GROUP" && <button onClick={onUngroup} className="hover:text-white">Ungroup</button>}
          <button onClick={onRemove} className="hover:text-red-400" title={b.type === "PHOTO" ? "Removes the photo from this album" : undefined}>
            Remove
          </button>
        </div>
      </div>

      {b.type === "HEADING" && (
        <input value={b.data.text ?? ""} onChange={(e) => onChange({ text: e.target.value })} placeholder="Heading" className={`${input} text-xl font-semibold`} />
      )}

      {b.type === "TEXT" && (
        <textarea
          rows={Math.min(14, Math.max(3, (b.data.text ?? "").split("\n").length + 1))}
          value={b.data.text ?? ""}
          onChange={(e) => onChange({ text: e.target.value })}
          placeholder="Tell the story… (blank line = new paragraph)"
          className={input}
        />
      )}

      {b.type === "DATE_MARKER" && (
        <div className="flex flex-wrap gap-2">
          <input value={b.data.label ?? ""} onChange={(e) => onChange({ label: e.target.value, auto: false })} placeholder="Label, e.g. Day 1" className={`${input} flex-1`} />
          <input type="date" value={b.data.date ?? ""} onChange={(e) => onChange({ date: e.target.value || undefined, auto: false })} className={`${input} w-auto`} />
        </div>
      )}

      {b.type === "DIVIDER" && <div className="mx-auto my-2 w-24 border-t border-neutral-700" />}

      {b.type === "MAP" && <MapBlockEditor data={b.data} onChange={onChange} albumPhotoIds={albumPhotoIds} />}

      {b.type === "PHOTO" && b.photoId && photos[b.photoId] && (
        <div className="flex flex-col gap-3 sm:flex-row">
          <PhotoImage photo={photos[b.photoId]} sizes="240px" className="h-40 w-full rounded object-cover sm:w-60" />
          <div className="flex-1 space-y-2 text-sm">
            <input value={b.data.caption ?? ""} onChange={(e) => onChange({ caption: e.target.value })} placeholder={photos[b.photoId].caption ?? "Caption (optional)"} className={input} />
            <div className="flex gap-1">
              {(["normal", "wide", "full"] as const).map((s) => (
                <button
                  key={s}
                  onClick={() => onChange({ size: s })}
                  className={`rounded px-2 py-1 capitalize ${(b.data.size ?? "wide") === s ? "bg-white text-black" : "border border-neutral-700"}`}
                >
                  {s === "full" ? "Full width" : s}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {b.type === "PHOTO_GROUP" && (
        <div className="space-y-2">
          <div className="flex gap-2">
            {(b.data.photoIds ?? []).map((id) =>
              photos[id] ? (
                <div key={id} className="relative">
                  <PhotoImage photo={photos[id]} sizes="160px" className="h-28 w-auto rounded object-cover" />
                  <button
                    onClick={() => onChange({ photoIds: (b.data.photoIds ?? []).filter((x) => x !== id) })}
                    className="absolute right-1 top-1 rounded bg-black/70 px-1 text-xs" title="Remove from group and album"
                  >
                    ✕
                  </button>
                </div>
              ) : null,
            )}
          </div>
          <input value={b.data.caption ?? ""} onChange={(e) => onChange({ caption: e.target.value })} placeholder="Caption for the group (optional)" className={`${input} text-sm`} />
        </div>
      )}
    </div>
  );
}
