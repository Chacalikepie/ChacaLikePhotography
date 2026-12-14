"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { deleteAlbum, saveAlbum } from "@/lib/albums/actions";
import { addPhotoBlocks, allPhotoIds, photoIdsInOrder, removePhotoFromBlocks, removePhotosFromBlocks, slugify } from "@/lib/albums/blocks";
import { LAYOUT_INFO, LAYOUT_TYPES, type AlbumBlock, type AlbumState, type LayoutOptions, type PhotoMap } from "@/lib/albums/types";
import type { PublicPhoto } from "@/lib/photos/types";
import { AlbumHeader } from "@/components/layouts/AlbumHeader";
import { LayoutRenderer } from "@/components/layouts/LayoutRenderer";
import { AlbumPassword } from "./AlbumPassword";
import { AutoAddTags } from "./AutoAddTags";
import { ExportDialog } from "./ExportDialog";
import { GridEditor } from "./GridEditor";
import { PhotoPicker } from "./PhotoPicker";
import { RemovePhotos } from "./RemovePhotos";
import { SortablePhotos } from "./SortablePhotos";
import { TravelPinEditor } from "./TravelPinEditor";
import { BookEditor } from "./book/BookEditor";
import { useAutosave, type SaveStatus } from "./useAutosave";

type Tab = "arrange" | "details" | "preview";

export function AlbumEditor({
  albumId, initialState, initialPhotos, initialLocked, initialAutoTags,
}: {
  albumId: string;
  initialState: AlbumState;
  initialPhotos: PhotoMap;
  initialLocked: boolean;
  initialAutoTags: string[];
}) {
  const [state, setState] = useState(initialState);
  const [photos, setPhotos] = useState(initialPhotos);
  const [tab, setTab] = useState<Tab>("arrange");
  const [picking, setPicking] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [exporting, setExporting] = useState(false);

  // Tidy the slug at save time so a half-typed "japan-" doesn't fail validation.
  const save = useCallback((s: AlbumState) => saveAlbum(albumId, { ...s, slug: slugify(s.slug || s.title) }), [albumId]);
  const { status } = useAutosave(state, save);

  const patch = (p: Partial<AlbumState>) => setState((s) => ({ ...s, ...p }));
  const setBlocks = useCallback((fn: (b: AlbumBlock[]) => AlbumBlock[]) => setState((s) => ({ ...s, blocks: fn(s.blocks) })), []);
  const setOptions = (o: Partial<LayoutOptions>) => setState((s) => ({ ...s, layoutOptions: { ...s.layoutOptions, ...o } }));

  const albumPhotoIds = useMemo(() => photoIdsInOrder(state.blocks), [state.blocks]);
  // Includes photos placed only on Story pages, so they can be removed too.
  const everyPhotoId = useMemo(() => allPhotoIds(state.blocks), [state.blocks]);

  function addPhotos(picked: PublicPhoto[]) {
    setPhotos((m) => ({ ...m, ...Object.fromEntries(picked.map((p) => [p.id, p])) }));
    // Oldest first, so a trip reads in the order it happened.
    const chronological = [...picked].sort((a, b) => a.takenAt.localeCompare(b.takenAt));
    setBlocks((b) => addPhotoBlocks(b, chronological.map((p) => p.id), state.layoutOptions.gridColumns));
    setPicking(false);
  }

  function removePhoto(photoId: string) {
    setBlocks((b) => removePhotoFromBlocks(b, photoId));
    if (state.coverPhotoId === photoId) patch({ coverPhotoId: null });
  }

  function removePhotos(ids: string[]) {
    setBlocks((b) => removePhotosFromBlocks(b, ids));
    if (state.coverPhotoId && ids.includes(state.coverPhotoId)) patch({ coverPhotoId: null });
    setRemoving(false);
  }

  /** Fill the album dates from its photos' capture dates. */
  function datesFromPhotos() {
    const days = albumPhotoIds.map((id) => photos[id]?.takenAt.slice(0, 10)).filter(Boolean).sort() as string[];
    if (days.length) patch({ startDate: days[0], endDate: days.at(-1)! });
  }

  const takenAtById = useMemo(() => Object.fromEntries(Object.values(photos).map((p) => [p.id, p.takenAt])), [photos]);

  return (
    <div className="space-y-6">
      {/* Header bar */}
      <div className="flex flex-wrap items-center gap-3">
        <Link href="/admin/albums" className="text-sm text-neutral-400 hover:text-white">← Albums</Link>
        <input
          value={state.title}
          onChange={(e) => patch({ title: e.target.value })}
          className="min-w-0 flex-1 bg-transparent text-2xl font-semibold outline-none focus:underline"
          aria-label="Album title"
        />
        <SaveIndicator status={status} />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={state.isPublished} onChange={(e) => patch({ isPublished: e.target.checked })} />
          Published
        </label>
        <label className="flex items-center gap-2 text-sm" title="Off: the album isn't listed on the Albums page, home page or footer (e.g. a trip that's only on the Travel map). Its link still works.">
          <input type="checkbox" checked={state.showInAlbums} onChange={(e) => patch({ showInAlbums: e.target.checked })} />
          On Albums page
        </label>
        <AlbumPassword albumId={albumId} initialLocked={initialLocked} />
        {state.isPublished && (
          <Link href={`/albums/${state.slug}`} target="_blank" className="text-sm text-neutral-400 underline hover:text-white">View</Link>
        )}
        <button onClick={() => setExporting(true)} className="rounded border border-neutral-700 px-3 py-1.5 text-sm hover:border-neutral-500">
          Export PDF
        </button>
      </div>

      {/* Layout picker */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {LAYOUT_TYPES.map((t) => (
          <button
            key={t}
            onClick={() => patch({ layoutType: t })}
            className={`rounded-lg border p-3 text-left text-sm transition ${
              state.layoutType === t ? "border-white bg-neutral-800" : "border-neutral-800 hover:border-neutral-600"
            }`}
          >
            <div className="font-medium">{LAYOUT_INFO[t].label}</div>
            <div className="mt-1 text-xs text-neutral-400">{LAYOUT_INFO[t].description}</div>
          </button>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1 border-b border-neutral-800">
        {(["arrange", "details", "preview"] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`-mb-px border-b-2 px-4 py-2 text-sm capitalize ${tab === t ? "border-white text-white" : "border-transparent text-neutral-400 hover:text-white"}`}
          >
            {t}
          </button>
        ))}
        <div className="ml-auto flex gap-2 pb-1">
          {everyPhotoId.length > 0 && (
            <button onClick={() => setRemoving(true)} className="rounded border border-neutral-700 px-3 py-1.5 text-sm hover:border-neutral-500">
              Remove photos…
            </button>
          )}
          <button onClick={() => setPicking(true)} className="rounded bg-white px-3 py-1.5 text-sm font-medium text-black">
            Add photos
          </button>
        </div>
      </div>

      {tab === "arrange" && (
        <>
          <LayoutOptionsBar layoutType={state.layoutType} options={state.layoutOptions} onChange={setOptions} />
          {state.layoutType === "CUSTOM_GRID" ? (
            <GridEditor blocks={state.blocks} photos={photos} options={state.layoutOptions} setBlocks={setBlocks} setOptions={setOptions} />
          ) : state.layoutType === "STORY" ? (
            <BookEditor
              album={state}
              photos={photos}
              takenAtById={takenAtById}
              setBlocks={setBlocks}
              setOptions={setOptions}
            />
          ) : (
            <SortablePhotos
              blocks={state.blocks}
              photos={photos}
              coverPhotoId={state.coverPhotoId}
              setBlocks={setBlocks}
              onRemove={removePhoto}
              onSetCover={(id) => patch({ coverPhotoId: id })}
            />
          )}
          {albumPhotoIds.length === 0 && (
            <p className="rounded-xl border border-dashed border-neutral-700 p-10 text-center text-neutral-400">
              No photos yet. <button onClick={() => setPicking(true)} className="text-white underline">Add photos</button> to get started.
            </p>
          )}
        </>
      )}

      {tab === "details" && (
        <AutoAddTags
          albumId={albumId}
          initialTags={initialAutoTags}
          albumPhotoIds={new Set(albumPhotoIds)}
          locked={initialLocked}
          onPhotos={addPhotos}
        />
      )}
      {tab === "details" && (
        <DetailsForm
          state={state}
          patch={patch}
          onDatesFromPhotos={datesFromPhotos}
          onDelete={() => deleteAlbum(albumId)}
        />
      )}

      {tab === "preview" && (
        <div className="space-y-10 rounded-xl border border-neutral-800 p-4 sm:p-8">
          {state.layoutType !== "STORY" && <AlbumHeader album={state} />}
          <LayoutRenderer album={state} photos={photos} embedded />
        </div>
      )}

      {picking && <PhotoPicker alreadyInAlbum={new Set(albumPhotoIds)} onAdd={addPhotos} onClose={() => setPicking(false)} />}
      {removing && (
        <RemovePhotos
          photoIds={everyPhotoId}
          photos={photos}
          coverPhotoId={state.coverPhotoId}
          onRemove={removePhotos}
          onClose={() => setRemoving(false)}
        />
      )}
      {exporting && <ExportDialog albumId={albumId} albumTitle={state.title} layoutType={state.layoutType} onClose={() => setExporting(false)} />}
    </div>
  );
}

function SaveIndicator({ status }: { status: SaveStatus }) {
  const text = { saved: "Saved", dirty: "Unsaved changes", saving: "Saving…", error: "" }[status.kind];
  return status.kind === "error" ? (
    <span className="text-sm text-red-400">{status.message}</span>
  ) : (
    <span className="text-sm text-neutral-500">{text}</span>
  );
}

function LayoutOptionsBar({
  layoutType, options, onChange,
}: {
  layoutType: AlbumState["layoutType"];
  options: LayoutOptions;
  onChange: (o: Partial<LayoutOptions>) => void;
}) {
  const range = (label: string, key: keyof LayoutOptions, min: number, max: number, fallback: number, step = 1) => (
    <label className="flex items-center gap-2">
      <span className="text-neutral-400">{label}</span>
      <input
        type="range" min={min} max={max} step={step}
        value={(options[key] as number | undefined) ?? fallback}
        onChange={(e) => onChange({ [key]: Number(e.target.value) })}
      />
      <span className="w-10 tabular-nums text-neutral-500">{(options[key] as number | undefined) ?? fallback}</span>
    </label>
  );
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
      {layoutType !== "SLIDESHOW" && layoutType !== "STORY" && range("Gap", "gap", 0, 32, layoutType === "FULL_BLEED" ? 24 : 6)}
      {layoutType === "JUSTIFIED" && range("Row height", "rowHeight", 140, 480, 260, 10)}
      {layoutType === "MASONRY" && range("Column width", "columnWidth", 200, 600, 320, 10)}
    </div>
  );
}

function DetailsForm({
  state, patch, onDatesFromPhotos, onDelete,
}: {
  state: AlbumState;
  patch: (p: Partial<AlbumState>) => void;
  onDatesFromPhotos: () => void;
  onDelete: () => void;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const input = "w-full rounded border border-neutral-700 bg-neutral-900 px-3 py-2";
  return (
    <div className="max-w-2xl space-y-4">
      <label className="block space-y-1 text-sm">
        <span className="text-neutral-400">Link</span>
        <div className="flex gap-2">
          <span className="self-center text-neutral-500">/albums/</span>
          <input
            value={state.slug}
            onChange={(e) => patch({ slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-") })}
            onBlur={() => patch({ slug: slugify(state.slug) })}
            className={input}
          />
          <button type="button" onClick={() => patch({ slug: slugify(state.title) })} className="shrink-0 text-xs text-neutral-400 underline">
            From title
          </button>
        </div>
      </label>
      <label className="block space-y-1 text-sm">
        <span className="text-neutral-400">Description</span>
        <textarea rows={4} value={state.description ?? ""} onChange={(e) => patch({ description: e.target.value || null })} className={input} />
      </label>
      <label className="block space-y-1 text-sm">
        <span className="text-neutral-400">Location</span>
        <input value={state.location ?? ""} onChange={(e) => patch({ location: e.target.value || null })} placeholder="e.g. Kyoto, Japan" className={input} />
      </label>
      <div className="flex flex-wrap items-end gap-3 text-sm">
        <label className="space-y-1">
          <span className="block text-neutral-400">Start date</span>
          <input type="date" value={state.startDate ?? ""} onChange={(e) => patch({ startDate: e.target.value || null })} className={input} />
        </label>
        <label className="space-y-1">
          <span className="block text-neutral-400">End date</span>
          <input type="date" value={state.endDate ?? ""} onChange={(e) => patch({ endDate: e.target.value || null })} className={input} />
        </label>
        <button type="button" onClick={onDatesFromPhotos} className="rounded border border-neutral-700 px-3 py-2 hover:border-neutral-500">
          Use photo dates
        </button>
      </div>
      <p className="text-sm text-neutral-500">Set the cover from the Arrange tab (★ on a photo). Without one, the first photo is used.</p>

      <TravelPinEditor state={state} patch={patch} />

      <div className="border-t border-neutral-800 pt-4">
        {confirmDelete ? (
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span>Delete this album? Its photos stay in your library.</span>
            <button onClick={onDelete} className="rounded bg-red-600 px-3 py-1.5 font-medium">Delete album</button>
            <button onClick={() => setConfirmDelete(false)} className="text-neutral-400">Cancel</button>
          </div>
        ) : (
          <button onClick={() => setConfirmDelete(true)} className="text-sm text-red-400 hover:text-red-300">Delete album…</button>
        )}
      </div>
    </div>
  );
}
