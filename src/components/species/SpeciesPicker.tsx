"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { searchSpecies, type SpeciesSearch } from "@/lib/species/actions";
import { groupLabel } from "@/lib/species/taxonomy";
import type { SpeciesChoice } from "@/lib/species/types";

/**
 * Chips + search box for picking species. Typing searches your species, birds in eBird's
 * taxonomy (names as in eBird and Merlin; banding codes like "GBHE" work too) and other
 * animals on iNaturalist. Picking a new one creates the species when you save. If iNaturalist
 * can't be reached, you can still add a species by name and fix it up later.
 */
export function SpeciesPicker({
  value, onChange, autoFocus, placeholder = "Search, e.g. snowy egret, GBHE or bobcat",
}: {
  value: SpeciesChoice[];
  onChange: (v: SpeciesChoice[]) => void;
  autoFocus?: boolean;
  placeholder?: string;
}) {
  const [text, setText] = useState("");
  const [results, setResults] = useState<SpeciesSearch | null>(null);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listId = useId();
  const latest = useRef("");

  // Debounced search; stale answers (for older text) are ignored.
  useEffect(() => {
    const q = text.trim();
    latest.current = q;
    if (q.length < 2) { setResults(null); setLoading(false); return; }
    setLoading(true);
    const t = setTimeout(async () => {
      const r = await searchSpecies(q).catch(() => ({ local: [], birds: [], inat: [], inatError: "search failed" }));
      if (latest.current !== q) return;
      setResults(r);
      setLoading(false);
      setActive(0);
    }, 250);
    return () => clearTimeout(t);
  }, [text]);

  const chosen = useMemo(() => new Set(value.map((v) => v.key)), [value]);
  // Each option is the chip it becomes (label + scientific name) plus a detail line for the list.
  const options: { choice: SpeciesChoice; detail: string }[] = useMemo(() => {
    if (!results) return [];
    const q = text.trim();
    const list: { choice: SpeciesChoice; detail: string }[] = [
      ...results.local.map((s) => ({
        choice: { key: `id:${s.id}`, label: s.commonName, sublabel: s.scientificName, ref: { id: s.id } },
        detail: [s.scientificName, groupLabel(s.group)].filter(Boolean).join(" · "),
      })),
      ...results.birds.map((b) => ({
        choice: { key: `ebird:${b.ebirdCode}`, label: b.commonName, sublabel: b.scientificName, ref: { ebirdCode: b.ebirdCode } },
        detail: [b.scientificName, b.bandingCode, "Birds", "new from eBird"].filter(Boolean).join(" · "),
      })),
      ...results.inat.map((t) => ({
        choice: { key: `inat:${t.inatTaxonId}`, label: t.commonName ?? t.scientificName, sublabel: t.scientificName, ref: { inatTaxonId: t.inatTaxonId } },
        detail: [t.commonName ? t.scientificName : null, t.rank !== "species" ? t.rank : null, groupLabel(t.group), "new from iNaturalist"].filter(Boolean).join(" · "),
      })),
    ];
    if (q && !list.some((o) => o.choice.label.toLowerCase() === q.toLowerCase())) {
      list.push({ choice: { key: `name:${q.toLowerCase()}`, label: q, sublabel: null, ref: { name: q } }, detail: "Add by name only (no taxonomy; you can edit it later)" });
    }
    return list.filter((o) => !chosen.has(o.choice.key));
  }, [results, text, chosen]);

  const pick = (o: SpeciesChoice) => {
    onChange([...value, o]);
    setText("");
    setResults(null);
  };

  return (
    <div className="relative">
      <div className="flex flex-wrap items-center gap-1.5 rounded border border-neutral-700 bg-neutral-900 px-2 py-1.5 focus-within:border-neutral-500">
        {value.map((s) => (
          <span key={s.key} className="flex items-center gap-1 rounded-full bg-emerald-900/60 py-0.5 pl-2.5 pr-1 text-sm" title={s.sublabel ?? undefined}>
            {s.label}
            <button
              type="button"
              onClick={() => onChange(value.filter((x) => x.key !== s.key))}
              aria-label={`Remove ${s.label}`}
              className="rounded-full px-1 text-neutral-300 hover:bg-emerald-800 hover:text-white"
            >
              ✕
            </button>
          </span>
        ))}
        <input
          value={text}
          autoFocus={autoFocus}
          onChange={(e) => { setText(e.target.value); setOpen(true); }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); setActive((i) => Math.min(i + 1, options.length - 1)); }
            else if (e.key === "ArrowUp") { e.preventDefault(); setActive((i) => Math.max(i - 1, 0)); }
            else if (e.key === "Enter") { e.preventDefault(); if (options[active]) pick(options[active].choice); }
            else if (e.key === "Backspace" && !text && value.length) onChange(value.slice(0, -1));
            else if (e.key === "Escape") setOpen(false);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          placeholder={value.length ? "" : placeholder}
          aria-label="Search species"
          aria-controls={listId}
          className="min-w-40 flex-1 bg-transparent py-0.5 text-sm outline-none"
        />
        {loading && <span className="text-xs text-neutral-500">Searching…</span>}
      </div>
      {open && options.length > 0 && (
        <ul id={listId} role="listbox" className="absolute z-30 mt-1 max-h-72 w-full overflow-auto rounded border border-neutral-700 bg-neutral-900 py-1 text-sm shadow-xl">
          {options.map(({ choice: o, detail }, i) => (
            <li key={o.key} role="option" aria-selected={i === active}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()} // keep focus in the input
                onMouseEnter={() => setActive(i)}
                onClick={() => pick(o)}
                className={`flex w-full flex-col px-3 py-1.5 text-left ${i === active ? "bg-neutral-800" : ""}`}
              >
                <span>{o.label}</span>
                <span className="text-xs text-neutral-500">{detail}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {results?.inatError && <p className="mt-1 text-xs text-amber-400">Couldn&apos;t reach iNaturalist ({results.inatError}); only your species are listed.</p>}
    </div>
  );
}
