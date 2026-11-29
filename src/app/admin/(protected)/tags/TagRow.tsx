"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteTag, renameTag } from "@/lib/tags/actions";
import type { TagCount } from "@/lib/tags/queries";

export function TagRow({ tag }: { tag: TagCount }) {
  const router = useRouter();
  const [name, setName] = useState(tag.name);
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();

  return (
    <li className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
      {editing ? (
        <form
          className="flex flex-1 items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              const res = await renameTag(tag.id, name);
              if (!res.ok) return setError(res.error);
              setEditing(false);
              setError(null);
              router.refresh();
            });
          }}
        >
          <input value={name} onChange={(e) => setName(e.target.value)} autoFocus aria-label="Tag name"
            className="min-w-0 flex-1 rounded border border-neutral-700 bg-neutral-900 px-2 py-1" />
          <button disabled={busy} className="rounded bg-white px-3 py-1 font-medium text-black disabled:opacity-50">Save</button>
          <button type="button" onClick={() => { setEditing(false); setName(tag.name); setError(null); }} className="text-neutral-400">Cancel</button>
        </form>
      ) : (
        <>
          <Link href={`/admin/library?tag=${encodeURIComponent(tag.slug)}`} className="font-medium hover:underline">{tag.name}</Link>
          <span className="text-neutral-500">{tag.count} photo{tag.count === 1 ? "" : "s"}</span>
          <span className="ml-auto flex items-center gap-3">
            <Link href={`/tags/${encodeURIComponent(tag.slug)}`} target="_blank" className="text-neutral-400 hover:text-white">View on site</Link>
            <button onClick={() => setEditing(true)} className="text-neutral-400 hover:text-white">Rename</button>
            {confirmDelete ? (
              <span className="flex items-center gap-2">
                <span className="text-red-300">Remove from {tag.count} photo{tag.count === 1 ? "" : "s"}?</span>
                <button disabled={busy} onClick={() => start(async () => { await deleteTag(tag.id); router.refresh(); })} className="rounded bg-red-600 px-2 py-0.5 font-medium">Delete</button>
                <button onClick={() => setConfirmDelete(false)} className="text-neutral-400">Cancel</button>
              </span>
            ) : (
              <button onClick={() => setConfirmDelete(true)} className="text-red-400 hover:text-red-300">Delete</button>
            )}
          </span>
        </>
      )}
      {error && <p className="w-full text-red-400">{error}</p>}
    </li>
  );
}
