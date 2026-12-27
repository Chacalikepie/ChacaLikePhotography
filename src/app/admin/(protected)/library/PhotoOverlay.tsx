"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { AdminPhotoData } from "@/lib/photos/adminPhoto";
import { loadAdminPhoto } from "@/lib/photos/libraryActions";
import { PhotoEditor } from "../photos/[id]/PhotoEditor";

/**
 * A photo opened from the library, shown over the grid so the grid (its filters, the photos
 * loaded so far, the scroll position) is still there when it closes. The arrows in the top
 * corners (or ← → on the keyboard) move through the library in grid order.
 */
export function PhotoOverlay({
  id, prevId, nextId, waitingForNext, position, onNavigate, onClose, onChanged,
}: {
  id: string;
  prevId: string | null;
  nextId: string | null;
  /** There's a next photo, but it hasn't loaded into the grid yet. */
  waitingForNext: boolean;
  position: { index: number; count: number } | null;
  onNavigate: (id: string) => void;
  onClose: () => void;
  /** After a save or delete, so the grid can refresh. */
  onChanged: () => void;
}) {
  // Loaded photos, so going back and forth is instant; neighbours are fetched ahead.
  const cache = useRef(new Map<string, Promise<AdminPhotoData | null>>());
  const fetchPhoto = useCallback((photoId: string) => {
    let p = cache.current.get(photoId);
    if (!p) {
      p = loadAdminPhoto(photoId);
      p.catch(() => cache.current.delete(photoId)); // let a retry fetch it again
      cache.current.set(photoId, p);
    }
    return p;
  }, []);

  const [data, setData] = useState<AdminPhotoData | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "missing" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    setState("loading");
    fetchPhoto(id).then(
      (d) => { if (live) { setData(d); setState(d ? "ready" : "missing"); } },
      () => { if (live) setState("error"); },
    );
    return () => { live = false; };
  }, [id, fetchPhoto, attempt]);

  // Fetch the neighbours ahead, and warm the browser's cache with their images.
  useEffect(() => {
    if (state !== "ready") return;
    for (const n of [nextId, prevId]) {
      if (!n) continue;
      fetchPhoto(n).then((d) => {
        const src = d?.photo?.sources.at(-1)?.src;
        if (src) new Image().src = src;
      }, () => {});
    }
  }, [state, nextId, prevId, fetchPhoto]);

  // Unsaved edits: ask before leaving this photo.
  const dirty = useRef(false);
  const onDirtyChange = useCallback((d: boolean) => { dirty.current = d; }, []);
  const mayLeave = useCallback(() => !dirty.current || window.confirm("Discard your unsaved changes to this photo?"), []);
  const go = useCallback((to: string | null) => { if (to && mayLeave()) onNavigate(to); }, [mayLeave, onNavigate]);
  const close = useCallback(() => { if (mayLeave()) onClose(); }, [mayLeave, onClose]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return; // typing
      if (e.key === "ArrowLeft") go(prevId);
      else if (e.key === "ArrowRight") go(nextId);
      else if (e.key === "Escape") close();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, close, prevId, nextId]);

  // The page behind doesn't scroll while this is open (and keeps its place).
  useEffect(() => {
    const html = document.documentElement;
    const before = html.style.overflow;
    html.style.overflow = "hidden";
    return () => { html.style.overflow = before; };
  }, []);

  const changed = (then: () => void) => () => {
    dirty.current = false;
    cache.current.clear(); // stale now
    then();
    onChanged();
  };

  const arrow = "flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-neutral-700 bg-neutral-900 text-xl hover:border-neutral-400 disabled:opacity-30 disabled:hover:border-neutral-700";
  return (
    <div role="dialog" aria-modal="true" aria-label="Photo" className="fixed inset-0 z-50 overflow-y-auto bg-neutral-950/[.97]">
      <div className="sticky top-0 z-10 flex items-center gap-3 bg-neutral-950/90 px-4 py-3 backdrop-blur sm:px-6">
        <button onClick={() => go(prevId)} disabled={!prevId} aria-label="Previous photo" title="Previous photo (←)" className={arrow}>←</button>
        <div className="flex min-w-0 flex-1 items-center justify-center gap-4 text-sm text-neutral-400">
          {position && <span>{position.index + 1} of {position.count}</span>}
          <Link href={`/admin/photos/${id}`} target="_blank" className="hidden underline hover:text-white sm:inline">Open in new tab</Link>
          <button onClick={close} className="rounded border border-neutral-700 px-3 py-1 hover:border-neutral-400 hover:text-white" title="Back to the library (Esc)">
            Close
          </button>
        </div>
        <button
          onClick={() => go(nextId)} disabled={!nextId} aria-label="Next photo"
          title={waitingForNext ? "Loading more photos…" : "Next photo (→)"} className={arrow}
        >
          {waitingForNext ? <span className="text-sm">…</span> : "→"}
        </button>
      </div>

      <div className="mx-auto max-w-6xl px-4 pb-10 sm:px-6">
        {state === "missing" && <p className="py-20 text-center text-neutral-400">This photo no longer exists.</p>}
        {state === "error" && (
          <p className="py-20 text-center text-neutral-400">
            Couldn&rsquo;t load this photo. <button onClick={() => setAttempt((n) => n + 1)} className="text-white underline">Try again</button>
          </p>
        )}
        {state === "loading" && !data && <p className="py-20 text-center text-neutral-500">Loading…</p>}
        {data && (state === "ready" || state === "loading") && (
          <div className={state === "loading" ? "pointer-events-none opacity-40 transition-opacity" : undefined}>
            <PhotoEditor data={data} onSaved={changed(onClose)} onDeleted={changed(onClose)} onDirtyChange={onDirtyChange} />
          </div>
        )}
      </div>
    </div>
  );
}
