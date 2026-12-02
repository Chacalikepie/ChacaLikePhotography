"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deletePhotos, updatePhotoDetails } from "@/lib/photos/actions";
import { setPhotoTags } from "@/lib/tags/actions";
import { TagInput, type TagSuggestion } from "@/components/tags/TagInput";

type Values = {
  title: string; caption: string; alt: string; isFavorite: boolean; onHomepage: boolean; isPublic: boolean; takenAt: string; tags: string[];
};

export function PhotoDetailsForm({ id, initial, tagSuggestions }: { id: string; initial: Values; tagSuggestions: TagSuggestion[] }) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [saving, startSaving] = useTransition();
  const [saved, setSaved] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const set = (p: Partial<Values>) => { setV((x) => ({ ...x, ...p })); setSaved(false); };
  const input = "w-full rounded border border-neutral-700 bg-neutral-900 px-3 py-2";

  return (
    <form
      className="space-y-4 text-sm"
      onSubmit={(e) => {
        e.preventDefault();
        startSaving(async () => {
          const { tags, ...details } = v;
          await Promise.all([
            updatePhotoDetails(id, { ...details, takenAt: v.takenAt !== initial.takenAt ? v.takenAt : null }),
            setPhotoTags(id, tags),
          ]);
          setSaved(true);
          router.refresh();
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
              onClick={() => startSaving(async () => { await deletePhotos([id]); router.push("/admin/library"); })}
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
