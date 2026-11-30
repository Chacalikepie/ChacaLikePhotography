"use client";

import { useEffect, useMemo, useState } from "react";
import { useLightbox } from "@/components/gallery/useLightbox";
import { toSrcSet } from "@/lib/photos/format";
import type { PublicPhoto } from "@/lib/photos/types";

/**
 * The home page's full-screen photo. One <picture> (the portrait pick on portrait screens,
 * the landscape pick otherwise, so only one downloads). Clicking it opens the photo whole,
 * in the lightbox, with its title, caption, date, camera details and tags.
 */
export function HeroPhoto({
  landscape, portrait, tags,
}: {
  landscape: PublicPhoto;
  portrait: PublicPhoto;
  tags: Record<string, string[]>;
}) {
  const same = landscape.id === portrait.id;
  // The lightbox holds only the photo on screen, so you can't arrow across to the other pick.
  const [shown, setShown] = useState(landscape);
  const [opening, setOpening] = useState(false);
  const photos = useMemo(() => [shown], [shown]);
  const lightbox = useLightbox(photos, undefined, { details: true, tags });
  const { open: openLightbox } = lightbox;

  useEffect(() => {
    if (!opening) return;
    openLightbox(shown.id);
    setOpening(false);
  }, [opening, shown, openLightbox]);

  function open() {
    const showingPortrait = !same && window.matchMedia("(orientation: portrait)").matches;
    setShown(showingPortrait ? portrait : landscape);
    setOpening(true);
  }

  return (
    <>
      <button
        type="button"
        onClick={open}
        aria-label={`View photo${landscape.title ? `: ${landscape.title}` : ""} with details`}
        className="absolute inset-0 block cursor-zoom-in"
      >
        <picture>
          {!same && <source media="(orientation: portrait)" srcSet={toSrcSet(portrait.sources)} sizes="100vw" />}
          <img
            src={landscape.sources.at(-1)!.src}
            srcSet={toSrcSet(landscape.sources)}
            sizes="100vw"
            alt={landscape.alt}
            fetchPriority="high"
            className="absolute inset-0 h-full w-full object-cover"
          />
        </picture>
      </button>
      {lightbox.element}
    </>
  );
}
