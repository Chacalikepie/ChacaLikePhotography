"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { deletePhotos, updatePhotoDetails } from "@/lib/photos/actions";
import { setPhotoTags } from "@/lib/tags/actions";
import { TagInput, type TagSuggestion } from "@/components/tags/TagInput";
import { SpeciesPicker } from "@/components/species/SpeciesPicker";
import { setPhotoSpecies } from "@/lib/species/actions";
import type { SpeciesChoice } from "@/lib/species/types";

type Values = {
  title: string; caption: string; alt: string; isFavorite: boolean; onHomepage: boolean; isPublic: boolean; takenAt: string; tags: string[]; species: SpeciesChoice[];
};

/** Set by the library's photo overlay, which closes itself rather than navigating. */
export type FormHandlers = {
  onSaved?: () => void;
  onDeleted?: () => void;
  /** Whether there are edits not yet saved (so moving to another photo can ask first). */
  onDirtyChange?: (dirty: boolean) => void;
};

/**
 * Saving goes back to the library. Opened from the library, that's a browser "back", so its
 * filters, sort and scroll position are kept.
 */
export function PhotoDetailsForm({
  id, initial, tagSuggestions, fromLibrary, onSaved, onDeleted, onDirtyChange,
}: {
  id: string;
  initial: Values;
  tagSuggestions: TagSuggestion[];
  fromLibrary: boolean;
} & FormHandlers) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [saving, startSaving] = useTransition();
  const [saved, setSaved] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const set = (p: Partial<Values>) => { setV((x) => ({ ...x, ...p })); setSaved(false); };
  const dirty = !saved && JSON.stringify(v) !== JSON.stringify(initial);
  useEffect(() => { onDirtyChange?.(dirty); }, [dirty, onDirtyChange]);
  useEffect(() => () => onDirtyChange?.(false), [onDirtyChange]);
  const input = "w-full rounded border border-neutral-700 bg-neutral-900 px-3 py-2";

  return (
    <form
      className="space-y-4 text-sm"
      onSubmit={(e) => {
        e.preventDefault();
        startSaving(async () => {
          const { tags, species, ...details } = v;
          await Promise.all([
            updatePhotoDetails(id, { ...details, takenAt: v.takenAt !== initial.takenAt ? v.takenAt : null }),
            setPhotoTags(id, tags),
            setPhotoSpecies(id, species.map((s) => s.ref)),
          ]);
          setSaved(true);
          if (onSaved) onSaved();
          else if (fromLibrary) router.back();
          else router.push("/admin/library");
        });
      }}
    >
      <label className="block space-y-1">
        <span className="text-neutral-400">Title</span>
        <input value={v.title} onChange={(e) => set({ title: e.target.value })} className={input} />
      </label>
      <label className="block space-y-1">
        <span className="text-neutral-400">Caption</span>
        <textarea rows={3} value={v.caption} onChange={(e) => set({ caption: e.target.value })} className={input} />
      </label>
      <div className="space-y-1">
        <span className="text-neutral-400">Tags</span>
        <TagInput value={v.tags} onChange={(tags) => set({ tags })} suggestions={tagSuggestions} placeholder="e.g. street, sunset, Kyoto" />
      </div>
      <div className="space-y-1">
        <span className="text-neutral-400">Species <span className="text-neutral-600">(puts the photo in the Wildlife field guide)</span></span>
        <SpeciesPicker value={v.species} onChange={(species) => set({ species })} />
      </div>
      <label className="block space-y-1">
        <span className="text-neutral-400">Alt text <span className="text-neutral-600">(describes the photo for screen readers)</span></span>
        <input value={v.alt} onChange={(e) => set({ alt: e.target.value })} className={input} />
      </label>
      <label className="block space-y-1">
        <span className="text-neutral-400">Date taken <span className="text-neutral-600">(local time where it was taken)</span></span>
        <input type="datetime-local" value={v.takenAt} onChange={(e) => set({ takenAt: e.target.value })} className={input} />
      </label>
      <div className="flex gap-6">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={v.isFavorite} onChange={(e) => set({ isFavorite: e.target.checked })} /> Favourite
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={v.onHomepage} onChange={(e) => set({ onHomepage: e.target.checked })} /> On home page
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={v.isPublic} onChange={(e) => set({ isPublic: e.target.checked })} /> Show on public site
        </label>
      </div>
      <div className="flex items-center gap-3">
        <button disabled={saving} className="rounded bg-white px-4 py-2 font-medium text-black disabled:opacity-50">
          {saving ? "Saving…" : "Save"}
        </button>
        {saved && <span className="text-emerald-400">Saved</span>}
      </div>

      <div className="border-t border-neutral-800 pt-4">
        {confirmDelete ? (
          <div className="flex flex-wrap items-center gap-3">
            <span>Delete this photo from the library, storage and every album?</span>
            <button
              type="button"
              onClick={() => startSaving(async () => { await deletePhotos([id]); if (onDeleted) onDeleted(); else router.push("/admin/library"); })}
              className="rounded bg-red-600 px-3 py-1.5 font-medium"
            >
              Delete photo
            </button>
            <button type="button" onClick={() => setConfirmDelete(false)} className="text-neutral-400">Cancel</button>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirmDelete(true)} className="text-red-400 hover:text-red-300">Delete photo…</button>
        )}
      </div>
    </form>
  );
}
