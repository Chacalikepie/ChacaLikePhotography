"use client";

import { useMemo } from "react";
import { PhotoImage } from "@/components/gallery/PhotoImage";
import { useLightbox } from "@/components/gallery/useLightbox";
import { blockCaptions, orderedPhotos, pageHeight, type LayoutProps } from "./common";

/** Each photo full width, one after another. In print: one photo per page, centred. */
export function FullBleedLayout({ blocks, photos, options, print }: LayoutProps) {
  const list = useMemo(() => orderedPhotos(blocks, photos), [blocks, photos]);
  const captions = useMemo(() => blockCaptions(blocks), [blocks]);
  const lightbox = useLightbox(list, captions);

  if (print) {
    return (
      <>
        {list.map((p) => {
          const caption = captions[p.id] ?? p.caption;
          return (
            <section
              key={p.id}
              className="print-page flex flex-col items-center justify-center gap-[3mm]"
              style={{ height: pageHeight(print) }}
            >
              <PhotoImage photo={p} sizes="100vw" priority className="min-h-0 max-w-full flex-1 object-contain" />
              {caption && <p className="text-center text-[9pt] text-neutral-600">{caption}</p>}
            </section>
          );
        })}
      </>
    );
  }

  return (
    <div className="flex flex-col" style={{ gap: options.gap ?? 24 }}>
      {list.map((p, i) => {
        const caption = captions[p.id] ?? p.caption;
        return (
          <figure key={p.id} className="relative left-1/2 w-screen max-w-[100vw] -translate-x-1/2">
            <button type="button" onClick={() => lightbox.open(p.id)} className="block w-full cursor-zoom-in">
              <PhotoImage photo={p} sizes="100vw" priority={i === 0} className="mx-auto block max-h-[92vh] w-full object-contain" />
            </button>
            {(caption || p.title) && (
              <figcaption className="mx-auto mt-2 max-w-3xl px-4 text-center text-sm text-neutral-400">
                {p.title && <span className="font-medium text-neutral-200">{p.title}</span>}
                {p.title && caption && " · "}
                {caption}
              </figcaption>
            )}
          </figure>
        );
      })}
      {lightbox.element}
    </div>
  );
}
