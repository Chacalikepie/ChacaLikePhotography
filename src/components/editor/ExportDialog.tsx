"use client";

import { useCallback, useEffect, useState } from "react";
import { PAGE_GUIDES, type LayoutType } from "@/lib/albums/types";
import type { ExportOptions } from "@/lib/export/options";
import { PAGE_SIZES } from "@/lib/print/pages";

type ExportRow = {
  id: string;
  status: "PENDING" | "RUNNING" | "DONE" | "FAILED";
  error: string | null;
  options: ExportOptions;
  createdAt: string;
  downloadUrl: string | null;
};

const DEFAULTS: ExportOptions = {
  pageSize: "A4", orientation: "portrait", marginMm: 12, bleedMm: 0, cropMarks: false, cover: true, details: false, quality: "web", part: "all",
};

const PARTS: { value: ExportOptions["part"]; label: string; button: string }[] = [
  { value: "all", label: "Whole book", button: "Create PDF" },
  { value: "interior", label: "Interior (no cover)", button: "Export interior" },
  { value: "cover", label: "Cover only", button: "Export cover" },
];

const NOTES: Partial<Record<LayoutType, string>> = {
  SLIDESHOW: "Slideshows print one photo per page.",
  CUSTOM_GRID: "The grid is split into pages. Turn on page breaks in the grid editor to see where they fall (portrait, 12 mm margin).",
  STORY: "Each book page becomes one PDF page. 12 × 8\" landscape matches the pages exactly; other sizes stretch them to fit.",
};

export function ExportDialog({
  albumId, albumTitle, layoutType, onClose,
}: {
  albumId: string;
  albumTitle: string;
  layoutType: LayoutType;
  onClose: () => void;
}) {
  // Story albums are 3:2 books: default to the matching landscape photobook, edge to edge.
  const [o, setO] = useState<ExportOptions>(
    layoutType === "STORY" ? { ...DEFAULTS, pageSize: "LANDSCAPE_12X8", marginMm: 0, cover: false } : DEFAULTS,
  );
  const [exports, setExports] = useState<ExportRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const set = (p: Partial<ExportOptions>) => setO((x) => ({ ...x, ...p }));

  const load = useCallback(async () => {
    const res = await fetch(`/api/albums/${albumId}/export`);
    if (res.ok) setExports((await res.json()).exports);
  }, [albumId]);

  useEffect(() => { void load(); }, [load]);

  // Poll while an export is in progress.
  const active = exports.some((e) => e.status === "PENDING" || e.status === "RUNNING");
  useEffect(() => {
    if (!active) return;
    const t = setInterval(load, 2000);
    return () => clearInterval(t);
  }, [active, load]);

  async function start() {
    setStarting(true);
    setError(null);
    const res = await fetch(`/api/albums/${albumId}/export`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(o),
    });
    setStarting(false);
    if (!res.ok) setError((await res.json().catch(() => ({}))).error ?? "Couldn't start the export");
    else await load();
  }

  const fixedOrientation = o.pageSize.startsWith("SQUARE") || PAGE_SIZES[o.pageSize].fixed;
  const select = "rounded border border-neutral-700 bg-neutral-900 px-2 py-1.5";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2 sm:p-6" onClick={onClose}>
      <div
        role="dialog" aria-modal aria-label="Export PDF"
        className="max-h-full w-full max-w-xl space-y-5 overflow-y-auto rounded-xl border border-neutral-800 bg-neutral-950 p-5 text-sm"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-lg font-semibold">Export PDF</h2>
            <p className="text-neutral-400">{albumTitle}</p>
          </div>
          <button onClick={onClose} className="text-neutral-400 hover:text-white" aria-label="Close">✕</button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="space-y-1">
            <span className="block text-neutral-400">Paper size</span>
            <select value={o.pageSize} onChange={(e) => set({ pageSize: e.target.value as ExportOptions["pageSize"] })} className={`${select} w-full`}>
              {PAGE_GUIDES.map((k) => <option key={k} value={k}>{PAGE_SIZES[k].label}</option>)}
            </select>
          </label>
          <label className="space-y-1">
            <span className="block text-neutral-400">Orientation</span>
            <select disabled={fixedOrientation} value={o.orientation} onChange={(e) => set({ orientation: e.target.value as ExportOptions["orientation"] })} className={`${select} w-full disabled:opacity-40`}>
              <option value="portrait">Portrait</option>
              <option value="landscape">Landscape</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="block text-neutral-400">Margin</span>
            <select value={o.marginMm} onChange={(e) => set({ marginMm: Number(e.target.value) })} className={`${select} w-full`}>
              <option value={0}>None (edge to edge)</option>
              <option value={6}>6 mm</option>
              <option value={12}>12 mm</option>
              <option value={20}>20 mm</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="block text-neutral-400">Image quality</span>
            <select value={o.quality} onChange={(e) => set({ quality: e.target.value as ExportOptions["quality"] })} className={`${select} w-full`}>
              <option value="web">Standard (2400 px, smaller file)</option>
              <option value="print">Print (full-resolution originals)</option>
            </select>
          </label>
        </div>

        <fieldset className="space-y-2">
          <legend className="mb-1 text-neutral-400">For a print shop</legend>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={o.bleedMm > 0} onChange={(e) => set({ bleedMm: e.target.checked ? 3 : 0 })} />
            Add 3 mm bleed
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={o.cropMarks} onChange={(e) => set({ cropMarks: e.target.checked })} />
            Crop marks
          </label>
          <p className="text-xs text-neutral-500">Ask your printer what they need. Most photobook services want bleed without crop marks.</p>
        </fieldset>

        {layoutType === "STORY" && (
          <fieldset className="space-y-2">
            <legend className="mb-1 text-neutral-400">What to export</legend>
            <div className="flex flex-wrap gap-1">
              {PARTS.map((p) => (
                <button
                  key={p.value}
                  type="button"
                  aria-pressed={o.part === p.value}
                  onClick={() => set({ part: p.value })}
                  className={`rounded border px-3 py-1.5 ${o.part === p.value ? "border-white bg-white text-black" : "border-neutral-700 text-neutral-300 hover:border-neutral-500"}`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <p className="text-xs text-neutral-500">
              Most printers want the cover and the interior as separate files. The cover is the book&apos;s Cover page.
            </p>
          </fieldset>
        )}

        {!(layoutType === "STORY" && o.part === "cover") && <fieldset className="space-y-2">
          <legend className="mb-1 text-neutral-400">Pages</legend>
          {layoutType !== "STORY" && (
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={o.cover} onChange={(e) => set({ cover: e.target.checked })} /> Cover page (cover photo, title, dates)
            </label>
          )}
          {o.part !== "cover" && <label className="flex items-center gap-2">
            <input type="checkbox" checked={o.details} onChange={(e) => set({ details: e.target.checked })} /> Photo notes at the end (captions, dates, camera settings)
          </label>}
        </fieldset>}

        {NOTES[layoutType] && <p className="text-neutral-400">{NOTES[layoutType]}</p>}
        {error && <p className="text-red-400">{error}</p>}

        <div className="flex justify-end">
          <button onClick={start} disabled={starting || active} className="rounded bg-white px-4 py-2 font-medium text-black disabled:opacity-40">
            {active ? "Exporting…" : starting ? "Starting…" : layoutType === "STORY" ? PARTS.find((p) => p.value === o.part)!.button : "Create PDF"}
          </button>
        </div>

        {exports.length > 0 && (
          <div className="space-y-2 border-t border-neutral-800 pt-4">
            <h3 className="text-neutral-400">Recent exports</h3>
            <ul className="space-y-1">
              {exports.map((e) => (
                <li key={e.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="text-neutral-500">{new Date(e.createdAt).toLocaleString()}</span>
                  <span className="text-neutral-400">{PAGE_SIZES[e.options.pageSize]?.label.split(" (")[0]}</span>
                  {e.options.part && e.options.part !== "all" && <span className="text-neutral-400">{e.options.part === "cover" ? "Cover" : "Interior"}</span>}
                  {e.status === "DONE" && e.downloadUrl && (
                    <a href={e.downloadUrl} className="ml-auto text-white underline">Download</a>
                  )}
                  {(e.status === "PENDING" || e.status === "RUNNING") && <span className="ml-auto text-amber-400">Rendering…</span>}
                  {e.status === "FAILED" && <span className="ml-auto text-red-400" title={e.error ?? undefined}>Failed{e.error ? `: ${e.error}` : ""}</span>}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
