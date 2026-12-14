"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createCategory, deleteCategory, moveCategory, renameCategory, type CategoryResult } from "@/lib/journal/actions";
import type { AdminCategory } from "@/lib/journal/queries";

/** Add, rename, reorder and delete Journal categories. The order is the filter chips' order. */
export function CategoryManager({ categories }: { categories: AdminCategory[] }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);

  const run = (fn: () => Promise<CategoryResult | void>, after?: () => void) =>
    start(async () => {
      const res = await fn();
      if (res && !res.ok) { setError(res.error); return; }
      setError(null);
      after?.();
      router.refresh();
    });

  return (
    <section className="space-y-3 text-sm">
      <div>
        <h2 className="font-medium">Categories</h2>
        <p className="text-neutral-500">Shown as filters on the Journal page, in this order. Deleting one keeps its posts, with no category.</p>
      </div>
      {categories.length > 0 && (
        <ul className="divide-y divide-neutral-800 rounded-xl border border-neutral-800">
          {categories.map((c, i) => (
            <CategoryRow
              key={`${c.id}:${c.name}`}
              category={c}
              first={i === 0}
              last={i === categories.length - 1}
              busy={busy}
              onRename={(n) => run(() => renameCategory(c.id, n))}
              onMove={(by) => run(() => moveCategory(c.id, by))}
              onDelete={() => run(() => deleteCategory(c.id))}
            />
          ))}
        </ul>
      )}
      <form
        className="flex gap-2"
        onSubmit={(e) => { e.preventDefault(); run(() => createCategory(name), () => setName("")); }}
      >
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New category, e.g. Trip reports"
          aria-label="New category name"
          maxLength={60}
          className="min-w-0 flex-1 rounded border border-neutral-700 bg-neutral-900 px-3 py-1.5"
        />
        <button disabled={busy || !name.trim()} className="rounded border border-neutral-700 px-3 py-1.5 hover:border-neutral-500 disabled:opacity-40">
          Add
        </button>
      </form>
      {error && <p className="text-red-400">{error}</p>}
    </section>
  );
}

function CategoryRow({
  category: c, first, last, busy, onRename, onMove, onDelete,
}: {
  category: AdminCategory;
  first: boolean;
  last: boolean;
  busy: boolean;
  onRename: (name: string) => void;
  onMove: (by: -1 | 1) => void;
  onDelete: () => void;
}) {
  const [name, setName] = useState(c.name);
  const [confirm, setConfirm] = useState(false);
  const changed = name.trim() !== c.name && !!name.trim();
  const icon = "rounded px-1.5 py-0.5 text-neutral-400 hover:bg-neutral-800 hover:text-white disabled:opacity-30 disabled:hover:bg-transparent";

  return (
    <li className="flex flex-wrap items-center gap-2 px-3 py-2">
      <form className="flex min-w-0 flex-1 items-center gap-2" onSubmit={(e) => { e.preventDefault(); if (changed) onRename(name); }}>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          aria-label={`Name of ${c.name}`}
          maxLength={60}
          className="min-w-0 flex-1 rounded border border-transparent bg-transparent px-2 py-1 hover:border-neutral-700 focus:border-neutral-600 focus:bg-neutral-900"
        />
        {changed && <button disabled={busy} className="rounded bg-white px-2 py-0.5 text-black disabled:opacity-50">Rename</button>}
      </form>
      <span className="w-16 text-right text-neutral-500">{c.count} post{c.count === 1 ? "" : "s"}</span>
      <button type="button" disabled={busy || first} onClick={() => onMove(-1)} className={icon} aria-label={`Move ${c.name} up`}>↑</button>
      <button type="button" disabled={busy || last} onClick={() => onMove(1)} className={icon} aria-label={`Move ${c.name} down`}>↓</button>
      {confirm ? (
        <span className="flex items-center gap-2">
          <button type="button" disabled={busy} onClick={onDelete} className="rounded bg-red-600 px-2 py-0.5 font-medium">Delete</button>
          <button type="button" onClick={() => setConfirm(false)} className="text-neutral-400">Cancel</button>
        </span>
      ) : (
        <button type="button" onClick={() => setConfirm(true)} className="px-1.5 text-red-400 hover:text-red-300" aria-label={`Delete ${c.name}`}>
          Delete
        </button>
      )}
    </li>
  );
}
