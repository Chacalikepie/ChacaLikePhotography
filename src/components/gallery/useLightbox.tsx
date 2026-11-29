"use client";

import { useCallback, useMemo, useState } from "react";
import Lightbox from "yet-another-react-lightbox";
import Captions from "yet-another-react-lightbox/plugins/captions";
import Zoom from "yet-another-react-lightbox/plugins/zoom";
import "yet-another-react-lightbox/styles.css";
import "yet-another-react-lightbox/plugins/captions.css";
import { formatTakenDate } from "@/lib/photos/format";
import type { PublicPhoto } from "@/lib/photos/types";

export function toSlides(photos: PublicPhoto[], captions: Record<string, string | undefined> = {}) {
  return photos.map((p) => {
    const largest = p.sources.at(-1)!;
    return {
      src: largest.src,
      width: largest.width,
      height: largest.height,
      alt: p.alt,
      srcSet: p.sources,
      title: p.title ?? undefined,
      description: [captions[p.id] ?? p.caption, formatTakenDate(p.takenAt)].filter(Boolean).join(" · "),
    };
  });
}

/**
 * One lightbox over a list of photos. `open(photoId)` shows that photo; arrow keys walk the list.
 * `captions` overrides a photo's own caption (e.g. album-specific captions).
 */
export function useLightbox(photos: PublicPhoto[], captions?: Record<string, string | undefined>) {
  const [index, setIndex] = useState(-1);
  const indexById = useMemo(() => new Map(photos.map((p, i) => [p.id, i])), [photos]);
  const slides = useMemo(() => toSlides(photos, captions), [photos, captions]);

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
      captions={{ descriptionTextAlign: "center" }}
      styles={{ container: { backgroundColor: "rgba(0,0,0,0.95)" } }}
    />
  );

  return { open, onLinkClick, element };
}
