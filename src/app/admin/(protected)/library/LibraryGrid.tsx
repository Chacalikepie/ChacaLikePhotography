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
import { PhotoOverlay } from "./PhotoOverlay";

export type { LibraryItem };

/** The "Add to album…" choice that makes a new album on Apply. */
const NEW_ALBUM = "__new";

/**
 * Date-grouped library grid. Click a photo to edit it (in an overlay, with arrows to the next
 * and previous ones), or switch to Select for bulk actions.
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
  // Changes picked in the toolbar, all saved together by Apply. undefined = leave as is.
  const [favourite, setFavourite] = useState<boolean | undefined>(undefined);
  const [home, setHome] = useState<boolean | undefined>(undefined);
  const [visible, setVisible] = useState<boolean | undefined>(undefined);
  const [album, setAlbum] = useState<string | null>(null); // an album id, or NEW_ALBUM
  const [newTags, setNewTags] = useState<string[]>([]);
  const [newSpecies, setNewSpecies] = useState<SpeciesChoice[]>([]);
  const [dropTags, setDropTags] = useState<TagCount[]>([]);
  const [dropSpecies, setDropSpecies] = useState<{ id: string; commonName: string }[]>([]);
  const [tagging, setTagging] = useState(false); // the "Tag…" field
  const [naming, setNaming] = useState(false); // the "Species…" field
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

  // The photo open in the overlay. It's in the URL's hash (#photo=…), so the browser's Back
  // closes it, and a reload opens it again; the grid underneath never goes anywhere.
  const [openId, setOpenId] = useState<string | null>(null);
  const pushedOpen = useRef(false); // whether opening added a history entry (so closing is a Back)
  useEffect(() => {
    const sync = () => {
      const id = new URLSearchParams(window.location.hash.slice(1)).get("photo");
      setOpenId(id);
      if (!id) pushedOpen.current = false;
    };
    sync();
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);
  const photoUrl = (id: string | null) =>
    window.location.pathname + window.location.search + (id ? `#photo=${encodeURIComponent(id)}` : "");
  const openPhoto = (id: string) => {
    window.history.pushState(null, "", photoUrl(id));
    pushedOpen.current = true;
    setOpenId(id);
  };
  const showPhoto = (id: string) => { window.history.replaceState(null, "", photoUrl(id)); setOpenId(id); };
  const closePhoto = () => {
    if (pushedOpen.current) window.history.back(); // popstate clears openId
    else { window.history.replaceState(null, "", photoUrl(null)); setOpenId(null); }
  };
  // On closing, make sure the last photo looked at is on screen (the arrows may have gone far).
  const lastOpen = useRef<string | null>(null);
  useEffect(() => {
    if (openId) { lastOpen.current = openId; return; }
    const id = lastOpen.current;
    lastOpen.current = null;
    if (id) document.querySelector(`[data-photo-id="${CSS.escape(id)}"]`)?.scrollIntoView({ block: "nearest" });
  }, [openId]);
  // The arrows go through the photos you can see, in grid order (as shift-click ranges do).
  const openIndex = openId ? order.indexOf(openId) : -1;
  const visibleCount = Object.entries(groupCounts).reduce((n, [key, c]) => (isOpen(Number(key.slice(0, 4)), key) ? n + c : n), 0);
  const moreToLoad = items.length < total;
  const atLoadedEnd = openIndex >= 0 && openIndex === order.length - 1 && moreToLoad;
  // Nearing the end of what's loaded: load the next page, as scrolling would.
  useEffect(() => {
    if (openIndex >= 0 && openIndex >= order.length - 5 && moreToLoad) loadMore();
  }, [openIndex, order.length, moreToLoad, loadMore]);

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

  const clearSelection = () => { setSelected(new Set()); anchor.current = null; };
  const clearPending = () => {
    setFavourite(undefined); setHome(undefined); setVisible(undefined); setAlbum(null);
    setNewTags([]); setNewSpecies([]); setDropTags([]); setDropSpecies([]);
    setTagging(false); setNaming(false);
  };
  const exitSelect = () => { setSelecting(false); clearSelection(); setConfirmDelete(false); clearPending(); };
  const toggle = <T,>(set: (f: (v: T | undefined) => T | undefined) => void, v: T) => set((cur) => (cur === v ? undefined : v));

  // Everything Apply will do, each with a way to drop it (the chips under the toolbar).
  const albumTitle = album === NEW_ALBUM ? "a new album" : albums.find((a) => a.id === album)?.title;
  const pending: { key: string; label: string; undo: () => void }[] = [
    ...(favourite !== undefined ? [{ key: "fav", label: favourite ? "★ Favourite" : "☆ Unfavourite", undo: () => setFavourite(undefined) }] : []),
    ...(home !== undefined ? [{ key: "home", label: home ? "⌂ On the home page" : "Off the home page", undo: () => setHome(undefined) }] : []),
    ...(visible !== undefined ? [{ key: "vis", label: visible ? "Show on the public site" : "Hide from the public site", undo: () => setVisible(undefined) }] : []),
    ...newTags.map((t) => ({ key: `+t:${t}`, label: `+ tag ${t}`, undo: () => setNewTags((x) => x.filter((y) => y !== t)) })),
    ...dropTags.map((t) => ({ key: `-t:${t.id}`, label: `− tag ${t.name}`, undo: () => setDropTags((x) => x.filter((y) => y.id !== t.id)) })),
    ...newSpecies.map((sp) => ({ key: `+s:${sp.key}`, label: `+ ${sp.label}`, undo: () => setNewSpecies((x) => x.filter((y) => y.key !== sp.key)) })),
    ...dropSpecies.map((sp) => ({ key: `-s:${sp.id}`, label: `− ${sp.commonName}`, undo: () => setDropSpecies((x) => x.filter((y) => y.id !== sp.id)) })),
    ...(album ? [{ key: "album", label: `Add to ${albumTitle}`, undo: () => setAlbum(null) }] : []),
  ];
  const apply = () => {
    const n = ids.length;
    const done = `Applied ${pending.length} change${pending.length === 1 ? "" : "s"} to ${n} photo${n === 1 ? "" : "s"}`;
    const chosenAlbum = album;
    run(async () => {
      if (favourite !== undefined || home !== undefined || visible !== undefined) {
        await setPhotoFlags(ids, { isFavorite: favourite, onHomepage: home, isPublic: visible });
      }
      if (newTags.length) await addTagsToPhotos(ids, newTags);
      for (const t of dropTags) await removeTagFromPhotos(ids, t.id);
      if (newSpecies.length) await addSpeciesToPhotos(ids, newSpecies.map((x) => x.ref));
      for (const sp of dropSpecies) await removeSpeciesFromPhotos(ids, sp.id);
      if (chosenAlbum && chosenAlbum !== NEW_ALBUM) await addPhotosToAlbum(chosenAlbum, ids);
      clearPending();
      clearSelection(); // ready for the next batch
      if (chosenAlbum === NEW_ALBUM) {
        const fd = new FormData();
        fd.set("title", "New album");
        ids.forEach((id) => fd.append("photoIds", id));
        await createAlbum(fd); // last: it goes to the new album's editor
      }
    }, done);
  };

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
            {/* Nothing below saves until Apply (except Delete). Click a highlighted one again to drop it. */}
            <ToolbarButton disabled={busy} active={favourite === true} onClick={() => toggle(setFavourite, true)}>★ Favourite</ToolbarButton>
            <ToolbarButton disabled={busy} active={favourite === false} onClick={() => toggle(setFavourite, false)}>☆ Unfavourite</ToolbarButton>
            <ToolbarButton disabled={busy} active={home === true} onClick={() => toggle(setHome, true)}>⌂ Home</ToolbarButton>
            <ToolbarButton disabled={busy} active={home === false} onClick={() => toggle(setHome, false)}>Off home</ToolbarButton>
            <ToolbarButton disabled={busy} active={visible === false} onClick={() => toggle(setVisible, false)}>Hide</ToolbarButton>
            <ToolbarButton disabled={busy} active={visible === true} onClick={() => toggle(setVisible, true)}>Show</ToolbarButton>
            <select
              disabled={busy}
              value={album ?? ""}
              onChange={(e) => setAlbum(e.target.value || null)}
              className={`rounded border px-2 py-1.5 disabled:opacity-40 ${album ? "border-sky-400 bg-sky-950 text-sky-200" : "border-neutral-700 bg-neutral-900"}`}
            >
              <option value="">Add to album…</option>
              <option value={NEW_ALBUM}>+ New album</option>
              {albums.map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}
            </select>
            <ToolbarButton disabled={busy} active={tagging || newTags.length > 0} onClick={() => setTagging((t) => !t)}>
              Tag…{newTags.length > 0 && ` (${newTags.length})`}
            </ToolbarButton>
            {selectedTags.some((t) => !dropTags.some((d) => d.id === t.id)) && (
              <select
                disabled={busy}
                value=""
                onChange={(e) => {
                  const tag = selectedTags.find((t) => t.id === e.target.value);
                  if (tag) setDropTags((d) => [...d, tag]);
                }}
                className="rounded border border-neutral-700 bg-neutral-900 px-2 py-1.5 disabled:opacity-40"
              >
                <option value="">Remove tag…</option>
                {selectedTags.filter((t) => !dropTags.some((d) => d.id === t.id)).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            )}
            <ToolbarButton disabled={busy} active={naming || newSpecies.length > 0} onClick={() => setNaming((n) => !n)}>
              Species…{newSpecies.length > 0 && ` (${newSpecies.length})`}
            </ToolbarButton>
            {selectedSpecies.some((x) => !dropSpecies.some((d) => d.id === x.id)) && (
              <select
                disabled={busy}
                value=""
                onChange={(e) => {
                  const sp = selectedSpecies.find((x) => x.id === e.target.value);
                  if (sp) setDropSpecies((d) => [...d, sp]);
                }}
                className="rounded border border-neutral-700 bg-neutral-900 px-2 py-1.5 disabled:opacity-40"
              >
                <option value="">Remove species…</option>
                {selectedSpecies.filter((x) => !dropSpecies.some((d) => d.id === x.id)).map((x) => <option key={x.id} value={x.id}>{x.commonName}</option>)}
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
            <button
              disabled={!ids.length || !pending.length || busy}
              onClick={apply}
              title={pending.length ? undefined : "Pick changes in the toolbar first"}
              className="ml-auto rounded bg-white px-3 py-1.5 font-medium text-black disabled:opacity-40"
            >
              Apply to {ids.length} photo{ids.length === 1 ? "" : "s"}
            </button>
            <button onClick={exitSelect} className="px-2 text-neutral-400 hover:text-white">Done</button>
          </>
        )}
        {selecting && tagging && (
          <div className="w-full pt-1">
            <TagInput value={newTags} onChange={setNewTags} suggestions={tags} placeholder="Tags to add, e.g. street, sunset" autoFocus />
          </div>
        )}
        {selecting && naming && (
          <div className="w-full pt-1">
            <SpeciesPicker value={newSpecies} onChange={setNewSpecies} placeholder="Species to add, e.g. snowy egret, GBHE" autoFocus />
          </div>
        )}
        {selecting && pending.length > 0 && (
          <div className="flex w-full flex-wrap items-center gap-1.5 pt-1 text-xs">
            <span className="text-neutral-500">On Apply:</span>
            {pending.map((c) => (
              <span key={c.key} className="flex items-center gap-1 rounded-full border border-sky-800 bg-sky-950/60 py-0.5 pl-2 pr-1 text-sky-200">
                {c.label}
                <button onClick={c.undo} disabled={busy} aria-label={`Don't apply: ${c.label}`} className="rounded-full px-1 text-sky-400 hover:text-white">×</button>
              </span>
            ))}
            <button onClick={clearPending} disabled={busy} className="ml-1 text-neutral-500 underline hover:text-white">Clear</button>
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
                      onOpen={() => openPhoto(p.id)}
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

      {openId && (
        <PhotoOverlay
          id={openId}
          prevId={openIndex > 0 ? order[openIndex - 1] : null}
          nextId={openIndex >= 0 && openIndex < order.length - 1 ? order[openIndex + 1] : null}
          waitingForNext={atLoadedEnd}
          position={openIndex >= 0 ? { index: openIndex, count: Math.max(visibleCount, order.length) } : null}
          onNavigate={showPhoto}
          onClose={closePhoto}
          onChanged={() => router.refresh()}
        />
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

function ToolbarButton({
  children, onClick, disabled, danger, active,
}: { children: React.ReactNode; onClick: () => void; disabled?: boolean; danger?: boolean; active?: boolean }) {
  return (
    <button
      onClick={onClick} disabled={disabled}
      aria-pressed={active}
      className={`rounded border px-3 py-1.5 disabled:opacity-40 ${
        danger ? "border-red-900 text-red-300 hover:border-red-700"
          : active ? "border-sky-400 bg-sky-400/15 text-sky-200"
            : "border-neutral-700 hover:border-neutral-500"
      }`}
    >
      {children}
    </button>
  );
}

function Tile({
  photo, selecting, selected, onSelect, onShiftOpen, onOpen,
}: {
  photo: LibraryItem;
  selecting: boolean;
  selected: boolean;
  onSelect: (shift: boolean) => void;
  onShiftOpen: () => void;
  /** A plain click: open it over the grid. */
  onOpen: () => void;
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
    <div className="relative" data-photo-id={photo.id} title={[photo.originalFilename, photo.tags.length ? `Tags: ${photo.tags.join(", ")}` : ""].filter(Boolean).join("\n")}>
      {selecting ? (
        <button onMouseDown={preventShiftTextSelect} onClick={(e) => onSelect(e.shiftKey)} className={`${cls} w-full`}>{body}</button>
      ) : (
        <Link
          // The real page, for ⌘/Ctrl-click and "Open in new tab".
          href={`/admin/photos/${photo.id}`}
          className={cls}
          onMouseDown={preventShiftTextSelect}
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.altKey || e.button !== 0) return;
            e.preventDefault();
            if (e.shiftKey) onShiftOpen(); // shift-click would open a new window; start selecting instead
            else onOpen();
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
