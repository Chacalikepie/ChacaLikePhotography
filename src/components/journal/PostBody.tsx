"use client";

import { useMemo, type CSSProperties } from "react";
import { PhotoImage } from "@/components/gallery/PhotoImage";
import { useLightbox } from "@/components/gallery/useLightbox";
import { Markdown } from "@/components/site/Markdown";
import { parseBody, type Segment } from "@/lib/journal/body";
import type { PublicPhoto } from "@/lib/photos/types";
import { ROW_WIDTH, TEXT_COLUMN } from "./columns";

/**
 * A Journal post's body: Markdown text in a reading column, with its photo embeds in place.
 * Clicking a photo opens it full screen; arrows walk through every photo in the post.
 *
 * On the site, `photos` holds only photos visitors may see, and embeds of anything else are
 * left out. The editor's preview passes every photo plus `hidden`, and marks those instead.
 */
export function PostBody({
  body, photos, hidden, preview = false,
}: {
  body: string;
  photos: Record<string, PublicPhoto>;
  hidden?: Set<string>;
  preview?: boolean;
}) {
  const segments = useMemo(() => parseBody(body), [body]);
  // Every photo shown, in reading order, once each.
  const ordered = useMemo(() => {
    const seen = new Set<string>();
    const out: PublicPhoto[] = [];
    for (const s of segments) {
      if (s.kind === "text") continue;
      for (const id of s.ids) if (photos[id] && !seen.has(id)) { seen.add(id); out.push(photos[id]); }
    }
    return out;
  }, [segments, photos]);
  const lightbox = useLightbox(ordered);

  return (
    <div className="space-y-8 sm:space-y-10">
      {segments.map((s, i) =>
        s.kind === "text" ? (
          <Markdown
            key={i}
            rich
            text={s.text}
            className={`${TEXT_COLUMN} space-y-5 text-[1.0625rem] leading-[1.75] text-neutral-300 sm:text-lg`}
          />
        ) : (
          <Embed key={i} segment={s} photos={photos} hidden={hidden} preview={preview} onOpen={lightbox.open} />
        ),
      )}
      {lightbox.element}
    </div>
  );
}

function Embed({
  segment, photos, hidden, preview, onOpen,
}: {
  segment: Exclude<Segment, { kind: "text" }>;
  photos: Record<string, PublicPhoto>;
  hidden?: Set<string>;
  preview: boolean;
  onOpen: (id: string) => void;
}) {
  const found = segment.ids.map((id) => ({ id, photo: photos[id] }));
  const shown = preview ? found : found.filter((f) => f.photo);
  if (!shown.length) return null;

  const width = segment.kind === "photo" ? TEXT_COLUMN : segment.kind === "row" ? ROW_WIDTH : "-mx-4 sm:mx-0";
  const sizes =
    segment.kind === "photo" ? "(max-width: 720px) 100vw, 680px"
    : segment.kind === "wide" ? "(max-width: 1280px) 100vw, 1280px"
    : `(max-width: 640px) 100vw, ${Math.round(1024 / shown.length)}px`;

  return (
    <figure className={width}>
      {/* A row keeps every photo the same height: each one's share of the width is its aspect ratio. */}
      <div className={segment.kind === "row" ? "flex flex-col gap-2 sm:flex-row" : ""}>
        {shown.map(({ id, photo }) => {
          const ratio = photo ? photo.width / photo.height : 1.5;
          return (
            <div
              key={id}
              style={segment.kind === "row" ? ({ "--r": ratio } as CSSProperties) : undefined}
              className={`relative ${segment.kind === "row" ? "min-w-0 sm:[flex:var(--r)_1_0%]" : ""}`}
            >
              {photo ? (
                <button
                  type="button"
                  onClick={() => onOpen(id)}
                  className={`block w-full overflow-hidden bg-neutral-900 ${segment.kind === "wide" ? "sm:rounded-lg" : "rounded-2xl sm:rounded-lg"}`}
                  aria-label={`View ${photo.alt} full screen`}
                >
                  <PhotoImage photo={photo} sizes={sizes} className="h-auto w-full" />
                </button>
              ) : (
                <div className="flex aspect-[3/2] items-center justify-center rounded-lg border border-dashed border-neutral-700 p-4 text-center text-sm text-neutral-500">
                  No photo with id “{id}” (deleted, or still processing)
                </div>
              )}
              {preview && hidden?.has(id) && (
                <span className="absolute left-2 top-2 rounded bg-black/75 px-1.5 py-0.5 text-xs text-amber-300">
                  Hidden on the site (not public, or in a locked album)
                </span>
              )}
            </div>
          );
        })}
      </div>
      {segment.caption && (
        <figcaption className={`mt-2 text-sm text-neutral-500 ${segment.kind === "wide" ? "px-4 sm:px-0" : ""}`}>{segment.caption}</figcaption>
      )}
    </figure>
  );
}
