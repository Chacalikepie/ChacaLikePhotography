"use client";

import { useEffect, useState } from "react";
import { setAlbumAutoTags } from "@/lib/albums/actions";
import { listTagsForAdmin } from "@/lib/tags/actions";
import type { PublicPhoto } from "@/lib/photos/types";
import { TagInput, type TagSuggestion } from "@/components/tags/TagInput";

/**
 * "Auto-add photos tagged …" for category albums (Birds, Landscape, Street…). Saved as soon
 * as it changes. Photos that already have the tags are added to the album right away; photos
 * tagged later are added when they're tagged. Taking a photo out of the album keeps it out
 * (unless it's tagged again).
 */
export function AutoAddTags({
  albumId, initialTags, albumPhotoIds, locked, onPhotos,
}: {
  albumId: string;
  initialTags: string[];
  albumPhotoIds: Set<string>;
  locked: boolean;
  onPhotos: (photos: PublicPhoto[]) => void;
}) {
  const [tags, setTags] = useState(initialTags);
  const [suggestions, setSuggestions] = useState<TagSuggestion[]>([]);
  const [status, setStatus] = useState<{ kind: "idle" | "saving" | "done" | "error"; text?: string }>({ kind: "idle" });

  useEffect(() => { listTagsForAdmin().then(setSuggestions).catch(() => {}); }, []);

  async function change(next: string[]) {
    setTags(next);
    setStatus({ kind: "saving" });
    try {
      const res = await setAlbumAutoTags(albumId, next);
      setTags(res.tags);
      const fresh = res.photos.filter((p) => !albumPhotoIds.has(p.id));
      if (fresh.length) onPhotos(fresh);
      setStatus({
        kind: "done",
        text: !res.tags.length
          ? "Auto-add is off."
          : fresh.length
            ? `Added ${fresh.length} photo${fresh.length === 1 ? "" : "s"} with ${res.tags.length === 1 ? "this tag" : "these tags"}.`
            : "Every photo with these tags is already in the album.",
      });
    } catch {
      setStatus({ kind: "error", text: "Couldn't save the auto-add tags." });
    }
  }

  return (
    <section className="space-y-2 rounded-xl border border-neutral-800 p-4 text-sm">
      <div>
        <h3 className="font-medium">Auto-add photos by tag</h3>
        <p className="text-neutral-400">
          Photos with any of these tags are added to this album, including photos you tag later. Good for albums like Birds,
          Landscape or Street. Removing a photo here keeps it out unless it&apos;s tagged again.
        </p>
      </div>
      <TagInput value={tags} onChange={change} suggestions={suggestions} placeholder="e.g. birds, landscape" />
      {status.kind === "saving" && <p className="text-neutral-500">Saving…</p>}
      {status.kind === "done" && <p className="text-emerald-400">{status.text}</p>}
      {status.kind === "error" && <p className="text-red-400">{status.text}</p>}
      {locked && tags.length > 0 && (
        <p className="text-amber-300">
          This album has a password, so photos added to it stop showing anywhere else on the site (Favorites, Wildlife…).
        </p>
      )}
    </section>
  );
}
