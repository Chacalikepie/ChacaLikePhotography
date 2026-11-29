"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import Lightbox from "yet-another-react-lightbox";
import Zoom from "yet-another-react-lightbox/plugins/zoom";
import Captions from "yet-another-react-lightbox/plugins/captions";
import "yet-another-react-lightbox/styles.css";
import "yet-another-react-lightbox/plugins/captions.css";
import { formatTakenDate } from "@/lib/photos/format";
import type { PublicPhoto } from "@/lib/photos/types";
import { PhotoImage } from "./PhotoImage";

export type GallerySection = { key: string; label?: string; sublabel?: string; photos: PublicPhoto[] };

const ROW_HEIGHT = 240; // target row height in px; rows stretch to fill the width

/**
 * Justified rows (photos keep their aspect ratio and each row fills the width),
 * with one lightbox that spans every section, so arrow keys walk the whole page.
 */
export function Gallery({ sections }: { sections: GallerySection[] }) {
  const flat = useMemo(() => sections.flatMap((s) => s.photos), [sections]);
  const indexById = useMemo(() => new Map(flat.map((p, i) => [p.id, i])), [flat]);
  const [index, setIndex] = useState(-1);

  const slides = useMemo(
    () =>
      flat.map((p) => {
        const largest = p.sources.at(-1)!;
        return {
          src: largest.src,
          width: largest.width,
          height: largest.height,
          alt: p.alt,
          srcSet: p.sources,
          title: p.title ?? undefined,
          description: [p.caption, formatTakenDate(p.takenAt)].filter(Boolean).join(" · "),
        };
      }),
    [flat],
  );

  return (
    <>
      {sections.map((section) => (
        <section key={section.key} className="mb-10">
          {section.label && (
            <h2 className="mb-3 text-lg font-medium">
              {section.label}
              {section.sublabel && <span className="ml-2 text-sm font-normal text-neutral-500">{section.sublabel}</span>}
            </h2>
          )}
          <div className="flex flex-wrap gap-1.5">
            {section.photos.map((p) => {
              const ratio = p.width / p.height;
              return (
                <Link
                  key={p.id}
                  href={`/photo/${p.id}`}
                  onClick={(e) => {
                    // Open the lightbox for normal clicks; keep ctrl/cmd-click for "open in new tab".
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                    e.preventDefault();
                    setIndex(indexById.get(p.id) ?? -1);
                  }}
                  className="relative block overflow-hidden bg-neutral-900"
                  style={{ flexGrow: ratio, flexBasis: ratio * ROW_HEIGHT, maxHeight: ROW_HEIGHT * 1.6 }}
                >
                  <div style={{ paddingBottom: `${100 / ratio}%` }} />
                  <PhotoImage
                    photo={p}
                    sizes={`(max-width: 640px) 100vw, ${Math.round(ratio * ROW_HEIGHT * 1.4)}px`}
                    className="absolute inset-0 h-full w-full object-cover transition duration-300 hover:scale-[1.02]"
                  />
                </Link>
              );
            })}
            {/* Filler so the last row doesn't stretch a lone photo across the page. */}
            <div aria-hidden style={{ flexGrow: 10, flexBasis: 0 }} />
          </div>
        </section>
      ))}

      <Lightbox
        open={index >= 0}
        index={index}
        close={() => setIndex(-1)}
        on={{ view: ({ index: i }) => setIndex(i) }}
        slides={slides}
        plugins={[Zoom, Captions]}
        carousel={{ finite: false, preload: 2 }}
        captions={{ descriptionTextAlign: "center" }}
        styles={{ container: { backgroundColor: "rgba(0,0,0,0.95)" } }}
      />
    </>
  );
}
