"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { loadPickerPhotos } from "@/lib/albums/actions";
import type { PickerPhoto } from "@/lib/albums/queries";
import { clickSelect, preventShiftTextSelect } from "@/lib/selection";
import { listTagsForAdmin } from "@/lib/tags/actions";
import type { TagCount } from "@/lib/tags/queries";
import { groupByAddedDay, groupByYearMonth } from "@/lib/photos/group";
import type { PublicPhoto } from "@/lib/photos/types";
import { PhotoImage } from "@/components/gallery/PhotoImage";

/**
 * Modal for choosing library photos. Filtering by date range makes trip albums quick:
 * set the trip dates, "Select all", "Add". Tag, species and sort match the library page.
 */
export function PhotoPicker({
  alreadyInAlbum, onAdd, onClose, single = false,
}: {
  alreadyInAlbum: Set<string>;
  onAdd: (photos: PublicPhoto[]) => void;
  onClose: () => void;
  /** Pick just one photo (e.g. the About page portrait). */
  single?: boolean;
}) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [tag, setTag] = useState("");
  const [notTag, setNotTag] = useState("");
  const [wildlife, setWildlife] = useState<"" | "yes" | "no">("");
  const [sort, setSort] = useState<"" | "added">("");
  const [hideInAlbum, setHideInAlbum] = useState(false);
  const [tags, setTags] = useState<TagCount[]>([]);
  const [photos, setPhotos] = useState<PickerPhoto[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [loading, startLoading] = useTransition();

  useEffect(() => {
    startLoading(async () =>
      setPhotos(
        await loadPickerPhotos({
          from: from || undefined,
          to: to || undefined,
          tag: tag || undefined,
          notTag: notTag || undefined,
          wildlife: wildlife || undefined,
          sort: sort || undefined,
        }),
      ),
    );
  }, [from, to, tag, notTag, wildlife, sort]);

  useEffect(() => { listTagsForAdmin().then(setTags); }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const canHide = !single && alreadyInAlbum.size > 0;
  const shown = useMemo(
    () => (canHide && hideInAlbum ? photos.filter((p) => !alreadyInAlbum.has(p.id)) : photos),
    [photos, canHide, hideInAlbum, alreadyInAlbum],
  );
  const groups = useMemo(() => (sort === "added" ? groupByAddedDay(shown) : groupByYearMonth(shown)), [shown, sort]);
  const available = shown.filter((p) => !alreadyInAlbum.has(p.id));
  const filtered = !!(from || to || tag || notTag || wildlife);
  const clearFilters = () => { setFrom(""); setTo(""); setTag(""); setNotTag(""); setWildlife(""); };

  // Shift-click selects everything between the last photo clicked and this one.
  const order = useMemo(() => groups.flatMap((y) => y.months.flatMap((m) => m.photos.map((p) => p.id))), [groups]);
  const anchor = useRef<string | null>(null);
  const toggle = (id: string, shift: boolean) => {
    if (single) {
      setSelected((s) => (s.has(id) ? new Set() : new Set([id])));
      return;
    }
    const from = shift ? anchor.current : null;
    setSelected((s) => clickSelect(s, order, id, from, (pid) => !alreadyInAlbum.has(pid)));
    anchor.current = id;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2 sm:p-6" onClick={onClose}>
      <div
        role="dialog" aria-modal aria-label={single ? "Choose a photo" : "Add photos"}
        className="flex max-h-full w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-neutral-800 bg-neutral-950"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="space-y-3 border-b border-neutral-800 p-4 text-sm">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="mr-auto text-lg font-semibold">{single ? "Choose a photo" : "Add photos"}</h2>
            <div className="flex gap-1 rounded-full border border-neutral-700 p-0.5" role="group" aria-label="Sort">
              <SortButton active={!sort} onClick={() => setSort("")}>Date taken</SortButton>
              <SortButton active={sort === "added"} onClick={() => setSort("added")}>Recently added</SortButton>
            </div>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <label className="space-y-1">
              <span className="block text-neutral-400">From</span>
              <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className={field} />
            </label>
            <label className="space-y-1">
              <span className="block text-neutral-400">To</span>
              <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className={field} />
            </label>
            {tags.length > 0 && (
              <>
                <label className="space-y-1">
                  <span className="block text-neutral-400">Tag</span>
                  <select value={tag} onChange={(e) => { setTag(e.target.value); if (e.target.value === notTag) setNotTag(""); }} className={field}>
                    <option value="">Any</option>
                    {tags.map((t) => <option key={t.id} value={t.slug}>{t.name} ({t.count})</option>)}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="block text-neutral-400">Without tag</span>
                  <select value={notTag} onChange={(e) => setNotTag(e.target.value)} className={field}>
                    <option value="">None</option>
                    {tags.filter((t) => t.slug !== tag).map((t) => <option key={t.id} value={t.slug}>{t.name}</option>)}
                  </select>
                </label>
              </>
            )}
            <label className="space-y-1">
              <span className="block text-neutral-400">Species</span>
              <select value={wildlife} onChange={(e) => setWildlife(e.target.value as "" | "yes" | "no")} className={field}>
                <option value="">Any</option>
                <option value="yes">Has a species</option>
                <option value="no">No species</option>
              </select>
            </label>
            {filtered && (
              <button onClick={clearFilters} className="px-1 py-1.5 text-neutral-400 hover:text-white">Reset filters</button>
            )}
            <div className="ml-auto flex flex-wrap items-center gap-3">
              {canHide && (
                <label className="flex items-center gap-2 text-neutral-300">
                  <input type="checkbox" checked={hideInAlbum} onChange={(e) => setHideInAlbum(e.target.checked)} />
                  Hide photos already in album
                </label>
              )}
              {!single && (
                <button
                  onClick={() => setSelected(new Set(available.map((p) => p.id)))}
                  disabled={!available.length}
                  className="rounded border border-neutral-700 px-3 py-1.5 hover:border-neutral-500 disabled:opacity-40"
                >
                  Select all {available.length ? `(${available.length})` : ""}
                </button>
              )}
              {selected.size > 0 && (
                <button onClick={() => setSelected(new Set())} className="px-2 py-1.5 text-neutral-400">Clear</button>
              )}
            </div>
          </div>
        </div>

        <div className="min-h-[40vh] flex-1 overflow-y-auto p-4">
          {loading && !photos.length && <p className="text-neutral-500">Loading…</p>}
          {!loading && !photos.length && <p className="text-neutral-500">No processed photos match these filters.</p>}
          {!loading && photos.length > 0 && !shown.length && (
            <p className="text-neutral-500">Every photo that matches is already in this album.</p>
          )}
          {groups.flatMap((y) => y.months).map((m) => (
            <section key={m.key} className="mb-6">
              <h3 className="mb-2 text-sm text-neutral-400">{m.label}</h3>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(110px,1fr))] gap-1.5">
                {m.photos.map((p) => {
                  const inAlbum = alreadyInAlbum.has(p.id);
                  const isSelected = selected.has(p.id);
                  return (
                    <button
                      key={p.id}
                      disabled={inAlbum}
                      onMouseDown={preventShiftTextSelect}
                      onClick={(e) => toggle(p.id, e.shiftKey)}
                      className={`relative aspect-square overflow-hidden rounded ${isSelected ? "ring-2 ring-white" : ""} ${inAlbum ? "opacity-30" : ""}`}
                      title={inAlbum ? "Already in this album" : undefined}
                    >
                      <PhotoImage photo={p} sizes="120px" className="h-full w-full object-cover" />
                      {isSelected && (
                        <span className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-white text-xs text-black">✓</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-neutral-800 p-4">
          {!single && <span className="mr-auto hidden text-xs text-neutral-500 sm:inline">Shift-click to select a range</span>}
          <button onClick={onClose} className="px-3 py-1.5 text-sm text-neutral-400">Cancel</button>
          <button
            disabled={!selected.size}
            onClick={() => onAdd(photos.filter((p) => selected.has(p.id)))}
            className="rounded bg-white px-4 py-1.5 text-sm font-medium text-black disabled:opacity-40"
          >
            {single ? "Use this photo" : <>Add {selected.size || ""} photo{selected.size === 1 ? "" : "s"}</>}
          </button>
        </div>
      </div>
    </div>
  );
}

const field = "rounded border border-neutral-700 bg-neutral-900 px-2 py-1";

function SortButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`rounded-full px-3 py-1 ${active ? "bg-white text-black" : "text-neutral-400 hover:text-white"}`}
    >
      {children}
    </button>
  );
}
