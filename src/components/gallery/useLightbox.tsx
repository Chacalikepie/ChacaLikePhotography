"use client";

import { useCallback, useMemo, useState } from "react";
import Lightbox from "yet-another-react-lightbox";
import Captions from "yet-another-react-lightbox/plugins/captions";
import Zoom from "yet-another-react-lightbox/plugins/zoom";
import "yet-another-react-lightbox/styles.css";
import "yet-another-react-lightbox/plugins/captions.css";
import { formatCamera, formatSettings, formatTakenDate } from "@/lib/photos/format";
import type { PublicPhoto } from "@/lib/photos/types";

export type LightboxOptions = {
  /** Show full details under each photo: caption, date and time, camera, lens, settings, tags. */
  details?: boolean;
  /** Tag names per photo id (shown with `details`). */
  tags?: Record<string, string[]>;
};

export function toSlides(photos: PublicPhoto[], captions: Record<string, string | undefined> = {}, opts: LightboxOptions = {}) {
  return photos.map((p) => {
    const largest = p.sources.at(-1)!;
    const caption = captions[p.id] ?? p.caption;
    return {
      src: largest.src,
      width: largest.width,
      height: largest.height,
      alt: p.alt,
      srcSet: p.sources,
      title: p.title ?? undefined,
      description: opts.details
        ? <PhotoDetails photo={p} caption={caption} tags={opts.tags?.[p.id]} />
        : [caption, formatTakenDate(p.takenAt)].filter(Boolean).join(" · "),
    };
  });
}

function PhotoDetails({ photo, caption, tags }: { photo: PublicPhoto; caption?: string | null; tags?: string[] }) {
  const gear = [formatCamera(photo.exif), photo.exif.lens, formatSettings(photo.exif)].filter(Boolean).join(" · ");
  return (
    <span className="mx-auto block max-w-2xl space-y-1 text-center">
      {caption && <span className="block text-base">{caption}</span>}
      <span className="block text-sm opacity-80">{formatTakenDate(photo.takenAt, true)}</span>
      {gear && <span className="block text-sm opacity-70">{gear}</span>}
      {tags?.length ? <span className="block text-sm opacity-70">{tags.map((t) => `#${t}`).join("  ")}</span> : null}
    </span>
  );
}

/**
 * One lightbox over a list of photos. `open(photoId)` shows that photo; arrow keys walk the list.
 * `captions` overrides a photo's own caption (e.g. album-specific captions).
 */
export function useLightbox(photos: PublicPhoto[], captions?: Record<string, string | undefined>, opts: LightboxOptions = {}) {
  const [index, setIndex] = useState(-1);
  const indexById = useMemo(() => new Map(photos.map((p, i) => [p.id, i])), [photos]);
  const { details, tags } = opts;
  const slides = useMemo(() => toSlides(photos, captions, { details, tags }), [photos, captions, details, tags]);

  const open = useCallback((id: string) => setIndex(indexById.get(id) ?? -1), [indexById]);

  /** onClick for a link to /photo/[id]: opens the lightbox, but keeps ctrl/cmd-click for new tabs. */
  const onLinkClick = useCallback(
    (id: string) => (e: React.MouseEvent) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      open(id);
    },
    [open],
  );

  const element = (
    <Lightbox
      open={index >= 0}
      index={Math.max(0, index)}
      close={() => setIndex(-1)}
      on={{ view: ({ index: i }) => setIndex(i) }}
      slides={slides}
      plugins={[Zoom, Captions]}
      carousel={{ finite: photos.length < 3, preload: 2 }}
      captions={{ descriptionTextAlign: "center", descriptionMaxLines: details ? 8 : 3 }}
      styles={{ container: { backgroundColor: "rgba(0,0,0,0.95)" } }}
    />
  );

  return { open, onLinkClick, element };
}
