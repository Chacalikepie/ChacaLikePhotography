"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { addPhotosToAlbum, createAlbum } from "@/lib/albums/actions";
import { deletePhotos, setPhotoFlags } from "@/lib/photos/actions";
import { addTagsToPhotos, removeTagFromPhotos } from "@/lib/tags/actions";
import { clickSelect, preventShiftTextSelect } from "@/lib/selection";
import { tagSlug } from "@/lib/tags/normalize";
import type { TagCount } from "@/lib/tags/queries";
import { TagInput } from "@/components/tags/TagInput";
import { ThumbSizeSlider, thumbGridColumns, useThumbSize } from "@/components/editor/ThumbSize";
import { SpeciesPicker } from "@/components/species/SpeciesPicker";
import { addSpeciesToPhotos, removeSpeciesFromPhotos } from "@/lib/species/actions";
import type { SpeciesChoice } from "@/lib/species/types";
import { groupByAddedDay, groupByYearMonth } from "@/lib/photos/group";
import { loadLibraryGroupIds, loadLibraryPage } from "@/lib/photos/libraryActions";
import type { LibraryFilter, LibraryItem } from "@/lib/photos/queries";
import { RetryButton } from "./client";

export type { LibraryItem };

/**
 * Date-grouped library grid. Click a photo to edit it, or switch to Select for bulk actions.
 * Shift-click selects every photo between the last one clicked and this one (and shift-clicking
 * outside Select mode starts selecting).
 *
 * Photos load a page at a time as you scroll, so a library of thousands opens quickly. Counts
 * and "Select month" cover every matching photo, loaded or not.
 */
export function LibraryGrid({
  filter, firstPage, total, groupCounts, albums, tags, groupNoun = "month",
}: {
  filter: LibraryFilter;
  firstPage: LibraryItem[];
  /** Matching photos in all, and per month (or upload day) key. */
  total: number;
  groupCounts: Record<string, number>;
  albums: { id: string; title: string }[];
  tags: TagCount[];
  /** What each sub-group is: a month taken (default) or an upload day ("Recently added"). */
  groupNoun?: "month" | "day";
}) {
  const router = useRouter();
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, startBusy] = useTransition();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [thumbSize, setThumbSize] = useThumbSize("admin.libraryThumbSize");

  const ids = [...selected];
  const [tagging, setTagging] = useState(false);
  const [newTags, setNewTags] = useState<string[]>([]);
  const [naming, setNaming] = useState(false); // the "Species…" panel
  const [newSpecies, setNewSpecies] = useState<SpeciesChoice[]>([]);
  // The photos loaded so far, in display order.
  const [items, setItems] = useState(firstPage);
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const groups = useMemo(() => (filter.sort === "added" ? groupByAddedDay(items) : groupByYearMonth(items)), [items, filter.sort]);
  const [collapsed, toggleCollapsed] = useCollapsed(`admin.libraryCollapsed.${filter.sort === "added" ? "added" : "taken"}`);
  const yearKey = (year: number) => `year:${year}`;
  const isOpen = (year: number, monthKey?: string) => !collapsed.has(yearKey(year)) && (!monthKey || !collapsed.has(monthKey));
  const yearCount = (year: number) =>
    Object.entries(groupCounts).reduce((n, [key, c]) => (key.startsWith(`${year}-`) ? n + c : n), 0);

  // After an edit or while uploads process, the page refreshes with a new first page: reload
  // everything loaded so far, so photos further down reflect the change too.
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return; }
    const loaded = itemsRef.current.length;
    if (loaded <= firstPage.length) setItems(firstPage);
    else loadLibraryPage(filter, 0, loaded).then(setItems);
    setGroupIds({}); // counts may have changed
  }, [firstPage, filter]);

  // Load the next page when the end of the grid comes within a couple of screens.
  const loadingMore = useRef(false);
  const [loadError, setLoadError] = useState(false);
  const loadMore = useCallback(async () => {
    if (loadingMore.current || itemsRef.current.length >= total) return;
    loadingMore.current = true;
    try {
      const more = await loadLibraryPage(filter, itemsRef.current.length);
      setItems((cur) => {
        const have = new Set(cur.map((p) => p.id));
        return [...cur, ...more.filter((p) => !have.has(p.id))];
      });
      setLoadError(false);
    } catch {
      setLoadError(true);
    } finally {
      loadingMore.current = false;
    }
  }, [filter, total]);
  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver((entries) => entries[0].isIntersecting && loadMore(), { rootMargin: "1500px" });
    io.observe(el);
    return () => io.disconnect();
  }, [loadMore, items.length]);

  // Every photo id in a group, fetched when its "Select month" is first used.
  const [groupIds, setGroupIds] = useState<Record<string, string[]>>({});
  // Tags that at least one selected photo has, for "Remove tag…".
  const selectedTags = useMemo(() => {
    const slugs = new Set(items.filter((p) => selected.has(p.id)).flatMap((p) => p.tags.map(tagSlug)));
    return tags.filter((t) => slugs.has(t.slug));
  }, [items, selected, tags]);
  // Species that at least one selected photo has, for "Remove species…".
  const selectedSpecies = useMemo(() => {
    const m = new Map<string, string>();
    for (const p of items) if (selected.has(p.id)) for (const s of p.species) m.set(s.id, s.commonName);
    return [...m].map(([id, commonName]) => ({ id, commonName })).sort((a, b) => a.commonName.localeCompare(b.commonName));
  }, [items, selected]);
  // Shift-click ranges only run over photos you can see, not ones in collapsed sections.
  const order = useMemo(
    () => groups.flatMap((y) => y.months.filter((m) => isOpen(y.year, m.key)).flatMap((m) => m.photos.map((p) => p.id))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [groups, collapsed],
  );
  const anchor = useRef<string | null>(null);
  const clickPhoto = (id: string, shift: boolean) => {
    const from = shift ? anchor.current : null;
    setSelected((s) => clickSelect(s, order, id, from));
    anchor.current = id;
  };
  /** Shift-click on a photo outside Select mode: start selecting with it. */
  const startSelecting = (id: string) => {
    setSelecting(true);
    setSelected(new Set([id]));
    anchor.current = id;
  };
  /** The group's ids if they're all known: fetched earlier, or all loaded. */
  const knownIds = (key: string, loaded: LibraryItem[]) =>
    groupIds[key] ?? (loaded.length >= (groupCounts[key] ?? 0) ? loaded.map((p) => p.id) : null);
  const allSelected = (key: string, loaded: LibraryItem[]) => {
    const ids = knownIds(key, loaded);
    return !!ids?.length && ids.every((id) => selected.has(id));
  };
  const selectGroup = async (key: string, loaded: LibraryItem[]) => {
    let ids = knownIds(key, loaded);
    if (!ids) {
      ids = await loadLibraryGroupIds(filter, key);
      setGroupIds((g) => ({ ...g, [key]: ids! }));
    }
    const list = ids;
    setSelected((s) => {
      const all = list.every((id) => s.has(id));
      const n = new Set(s);
      list.forEach((id) => (all ? n.delete(id) : n.add(id)));
      return n;
    });
  };

  const run = (fn: () => Promise<unknown>, done?: string) =>
    startBusy(async () => {
      await fn();
      setNotice(done ?? null);
      router.refresh();
    });

  const exitSelect = () => { setSelecting(false); setSelected(new Set()); setConfirmDelete(false); setTagging(false); setNaming(false); anchor.current = null; };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="sticky top-0 z-20 -mx-4 flex flex-wrap items-center gap-2 border-b border-neutral-800 bg-neutral-950/95 px-4 py-2 text-sm backdrop-blur sm:-mx-6 sm:px-6">
        {!selecting ? (
          <button onClick={() => setSelecting(true)} className="rounded border border-neutral-700 px-3 py-1.5 hover:border-neutral-500">Select</button>
        ) : (
          <>
            <span className="mr-2 font-medium">{selected.size} selected</span>
            <span className="mr-2 hidden text-xs text-neutral-500 lg:inline">Shift-click to select a range</span>
            <ToolbarButton disabled={!ids.length || busy} onClick={() => run(() => setPhotoFlags(ids, { isFavorite: true }), "Marked as favourites")}>★ Favourite</ToolbarButton>
            <ToolbarButton disabled={!ids.length || busy} onClick={() => run(() => setPhotoFlags(ids, { isFavorite: false }))}>☆ Unfavourite</ToolbarButton>
            <ToolbarButton disabled={!ids.length || busy} onClick={() => run(() => setPhotoFlags(ids, { onHomepage: true }), "Added to the home page")}>⌂ Home</ToolbarButton>
            <ToolbarButton disabled={!ids.length || busy} onClick={() => run(() => setPhotoFlags(ids, { onHomepage: false }), "Removed from the home page")}>Off home</ToolbarButton>
            <ToolbarButton disabled={!ids.length || busy} onClick={() => run(() => setPhotoFlags(ids, { isPublic: false }), "Hidden from the public site")}>Hide</ToolbarButton>
            <ToolbarButton disabled={!ids.length || busy} onClick={() => run(() => setPhotoFlags(ids, { isPublic: true }), "Shown on the public site")}>Show</ToolbarButton>
            <select
              disabled={!ids.length || busy}
              value=""
              onChange={(e) => {
                const v = e.target.value;
                if (v === "__new") {
                  const fd = new FormData();
                  fd.set("title", "New album");
                  ids.forEach((id) => fd.append("photoIds", id));
                  startBusy(() => createAlbum(fd)); // redirects to the new album's editor
                } else if (v) {
                  run(async () => {
                    const res = await addPhotosToAlbum(v, ids);
                    if (res.ok) setNotice(`Added ${res.added} photo${res.added === 1 ? "" : "s"} to ${albums.find((a) => a.id === v)?.title}`);
                  });
                }
              }}
              className="rounded border border-neutral-700 bg-neutral-900 px-2 py-1.5 disabled:opacity-40"
            >
              <option value="">Add to album…</option>
              <option value="__new">+ New album</option>
              {albums.map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}
            </select>
            <ToolbarButton disabled={!ids.length || busy} onClick={() => { setTagging((t) => !t); setNaming(false); }}>Tag…</ToolbarButton>
            {selectedTags.length > 0 && (
              <select
                disabled={!ids.length || busy}
                value=""
                onChange={(e) => {
                  const tag = tags.find((t) => t.id === e.target.value);
                  if (tag) run(() => removeTagFromPhotos(ids, tag.id), `Removed "${tag.name}"`);
                }}
                className="rounded border border-neutral-700 bg-neutral-900 px-2 py-1.5 disabled:opacity-40"
              >
                <option value="">Remove tag…</option>
                {selectedTags.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            )}
            <ToolbarButton disabled={!ids.length || busy} onClick={() => { setNaming((n) => !n); setTagging(false); }}>Species…</ToolbarButton>
            {selectedSpecies.length > 0 && (
              <select
                disabled={!ids.length || busy}
                value=""
                onChange={(e) => {
                  const sp = selectedSpecies.find((x) => x.id === e.target.value);
                  if (sp) run(() => removeSpeciesFromPhotos(ids, sp.id), `Removed ${sp.commonName}`);
                }}
                className="rounded border border-neutral-700 bg-neutral-900 px-2 py-1.5 disabled:opacity-40"
              >
                <option value="">Remove species…</option>
                {selectedSpecies.map((x) => <option key={x.id} value={x.id}>{x.commonName}</option>)}
              </select>
            )}
            {confirmDelete ? (
              <span className="flex items-center gap-2">
                <span className="text-red-300">Delete {ids.length} photo{ids.length === 1 ? "" : "s"} permanently?</span>
                <button
                  disabled={busy}
                  onClick={() => run(async () => { await deletePhotos(ids); setSelected(new Set()); setConfirmDelete(false); }, "Deleted")}
                  className="rounded bg-red-600 px-3 py-1.5 font-medium"
                >
                  Delete
                </button>
                <button onClick={() => setConfirmDelete(false)} className="text-neutral-400">Cancel</button>
              </span>
            ) : (
              <ToolbarButton disabled={!ids.length || busy} onClick={() => setConfirmDelete(true)} danger>Delete…</ToolbarButton>
            )}
            <button onClick={exitSelect} className="ml-auto px-2 text-neutral-400 hover:text-white">Done</button>
          </>
        )}
        {selecting && tagging && (
          <div className="flex w-full flex-wrap items-start gap-2 pt-1">
            <div className="min-w-64 flex-1">
              <TagInput value={newTags} onChange={setNewTags} suggestions={tags} placeholder="Tags to add, e.g. street, sunset" autoFocus />
            </div>
            <button
              disabled={!ids.length || !newTags.length || busy}
              onClick={() =>
                run(async () => {
                  await addTagsToPhotos(ids, newTags);
                  setNewTags([]);
                  setTagging(false);
                }, `Tagged ${ids.length} photo${ids.length === 1 ? "" : "s"}`)
              }
              className="rounded bg-white px-3 py-1.5 font-medium text-black disabled:opacity-40"
            >
              Add to {ids.length} photo{ids.length === 1 ? "" : "s"}
            </button>
          </div>
        )}
        {selecting && naming && (
          <div className="flex w-full flex-wrap items-start gap-2 pt-1">
            <div className="min-w-64 flex-1">
              <SpeciesPicker value={newSpecies} onChange={setNewSpecies} autoFocus />
            </div>
            <button
              disabled={!ids.length || !newSpecies.length || busy}
              onClick={() =>
                run(async () => {
                  await addSpeciesToPhotos(ids, newSpecies.map((x) => x.ref));
                  setNewSpecies([]);
                  setNaming(false);
                }, `Set species on ${ids.length} photo${ids.length === 1 ? "" : "s"}`)
              }
              className="rounded bg-white px-3 py-1.5 font-medium text-black disabled:opacity-40"
            >
              Add to {ids.length} photo{ids.length === 1 ? "" : "s"}
            </button>
          </div>
        )}
        {busy && <span className="text-neutral-500">Working…</span>}
        {!busy && notice && <span className="text-emerald-400">{notice}</span>}
        {!selecting && <div className="ml-auto"><ThumbSizeSlider size={thumbSize} onChange={setThumbSize} /></div>}
      </div>

      {groups.map((y) => (
        <section key={y.year} className="space-y-6">
          <h2 className="text-xl font-semibold">
            <button
              onClick={() => toggleCollapsed(yearKey(y.year))}
              aria-expanded={isOpen(y.year)}
              className="flex items-baseline gap-2 hover:text-white"
            >
              <Chevron open={isOpen(y.year)} />
              {y.year} <span className="text-sm font-normal text-neutral-500">{yearCount(y.year) || y.count} photos</span>
            </button>
          </h2>
          {isOpen(y.year) && y.months.map((m) => (
            <div key={m.key} className="space-y-2">
              <h3 className="flex items-center gap-3 text-sm font-medium text-neutral-400">
                <button
                  onClick={() => toggleCollapsed(m.key)}
                  aria-expanded={isOpen(y.year, m.key)}
                  className="flex items-baseline gap-2 hover:text-white"
                >
                  <Chevron open={isOpen(y.year, m.key)} />
                  {m.label} · {groupCounts[m.key] ?? m.photos.length}
                </button>
                {selecting && (
                  <button onClick={() => selectGroup(m.key, m.photos)} className="text-xs text-neutral-500 underline hover:text-white">
                    {allSelected(m.key, m.photos) ? `Deselect ${groupNoun}` : `Select ${groupNoun}`}
                  </button>
                )}
              </h3>
              {isOpen(y.year, m.key) && (
                <div className="grid gap-2" style={{ gridTemplateColumns: thumbGridColumns(thumbSize) }}>
                  {m.photos.map((p) => (
                    <Tile
                      key={p.id} photo={p} selecting={selecting} selected={selected.has(p.id)}
                      onSelect={(shift) => clickPhoto(p.id, shift)}
                      onShiftOpen={() => startSelecting(p.id)}
                    />
                  ))}
                </div>
              )}
            </div>
          ))}
        </section>
      ))}

      {items.length < total && (
        <div ref={sentinel} className="py-6 text-center text-sm text-neutral-500">
          {loadError ? (
            <button onClick={loadMore} className="underline hover:text-white">Couldn&rsquo;t load more photos. Try again</button>
          ) : (
            <>Loading more… ({items.length} of {total})</>
          )}
        </div>
      )}
    </div>
  );
}

/** Which years and months are collapsed, remembered in this browser (per sort, as the groups differ). */
function useCollapsed(storageKey: string) {
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  // Read after mount (the server render can't see localStorage).
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
      setCollapsed(new Set(Array.isArray(saved) ? saved.filter((k) => typeof k === "string") : []));
    } catch { setCollapsed(new Set()); }
  }, [storageKey]);
  const toggle = (key: string) =>
    setCollapsed((c) => {
      const n = new Set(c);
      if (!n.delete(key)) n.add(key);
      try { localStorage.setItem(storageKey, JSON.stringify([...n])); } catch { /* private mode: just this visit */ }
      return n;
    });
  return [collapsed, toggle] as const;
}

function Chevron({ open }: { open: boolean }) {
  return <span aria-hidden className={`inline-block w-3 text-neutral-500 transition-transform ${open ? "rotate-90" : ""}`}>▸</span>;
}

function ToolbarButton({ children, onClick, disabled, danger }: { children: React.ReactNode; onClick: () => void; disabled?: boolean; danger?: boolean }) {
  return (
    <button
      onClick={onClick} disabled={disabled}
      className={`rounded border px-3 py-1.5 disabled:opacity-40 ${danger ? "border-red-900 text-red-300 hover:border-red-700" : "border-neutral-700 hover:border-neutral-500"}`}
    >
      {children}
    </button>
  );
}

function Tile({
  photo, selecting, selected, onSelect, onShiftOpen,
}: {
  photo: LibraryItem;
  selecting: boolean;
  selected: boolean;
  onSelect: (shift: boolean) => void;
  onShiftOpen: () => void;
}) {
  const date = new Date(photo.takenAt).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const body = (
    <>
      {photo.thumbUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={photo.thumbUrl} alt={photo.originalFilename} loading="lazy"
          className={`h-full w-full object-cover ${photo.isPublic ? "" : "opacity-50"}`}
          style={photo.placeholder ? { backgroundImage: `url(${photo.placeholder})`, backgroundSize: "cover" } : undefined}
        />
      ) : (
        <div className="flex h-full items-center justify-center p-2 text-center text-xs text-neutral-500">
          {photo.status === "FAILED" ? "Processing failed" : "Processing…"}
        </div>
      )}
      <div className="absolute left-1 top-1 flex gap-1 text-[11px]">
        {photo.isFavorite && <span className="rounded bg-black/70 px-1 text-amber-300" title="Favorite: on the Favorites page">★</span>}
        {photo.onHomepage && <span className="rounded bg-black/70 px-1 text-sky-300" title="On the home page">⌂</span>}
        {!photo.isPublic && <span className="rounded bg-black/70 px-1 text-neutral-300">Hidden</span>}
        {photo.species.length > 0 && (
          <span className="max-w-[9rem] truncate rounded bg-black/70 px-1 text-emerald-300" title={photo.species.map((s) => s.commonName).join(", ")}>
            {photo.species.map((s) => s.commonName).join(", ")}
          </span>
        )}
      </div>
      <span className="absolute inset-x-0 bottom-0 flex items-center gap-1 bg-gradient-to-t from-black/80 to-transparent px-2 pb-1 pt-4 text-[11px] text-neutral-200 opacity-0 transition group-hover:opacity-100">
        {date}
        {photo.takenAtSource === "FILE" && <span className="rounded bg-neutral-700 px-1" title="No capture date in the photo's metadata, so the file date was used">file date</span>}
        {photo.takenAtSource === "UPLOAD" && <span className="rounded bg-neutral-700 px-1">upload date</span>}
        {photo.takenAtSource === "MANUAL" && <span className="rounded bg-neutral-700 px-1">set by hand</span>}
      </span>
      {selecting && (
        <span className={`absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full border text-xs ${selected ? "border-white bg-white text-black" : "border-white/70 bg-black/40"}`}>
          {selected && "✓"}
        </span>
      )}
    </>
  );

  const cls = `group relative block aspect-square overflow-hidden rounded-lg bg-neutral-900 ${selected ? "ring-2 ring-white" : ""}`;
  return (
    <div className="relative" title={[photo.originalFilename, photo.tags.length ? `Tags: ${photo.tags.join(", ")}` : ""].filter(Boolean).join("\n")}>
      {selecting ? (
        <button onMouseDown={preventShiftTextSelect} onClick={(e) => onSelect(e.shiftKey)} className={`${cls} w-full`}>{body}</button>
      ) : (
        <Link
          href={`/admin/photos/${photo.id}?from=library`}
          className={cls}
          onMouseDown={preventShiftTextSelect}
          onClick={(e) => {
            if (!e.shiftKey) return;
            e.preventDefault(); // shift-click would open a new window; start selecting instead
            onShiftOpen();
          }}
        >
          {body}
        </Link>
      )}
      {photo.status === "FAILED" && (
        <div className="absolute inset-x-0 top-0 flex items-center justify-between gap-1 rounded-t-lg bg-red-950/90 px-2 py-1 text-[11px]">
          <span className="truncate text-red-200" title={photo.error ?? undefined}>Failed</span>
          <RetryButton photoId={photo.id} />
        </div>
      )}
    </div>
  );
}
