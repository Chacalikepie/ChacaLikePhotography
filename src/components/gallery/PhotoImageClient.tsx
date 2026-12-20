"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { toSrcSet } from "@/lib/photos/format";
import type { PublicPhoto } from "@/lib/photos/types";

export type PhotoImageProps = {
  photo: Pick<PublicPhoto, "alt" | "sources" | "placeholder" | "width" | "height">;
  /** The <img sizes> hint, e.g. "(min-width: 1024px) 50vw, 100vw". */
  sizes: string;
  className?: string;
  style?: CSSProperties;
  priority?: boolean;
};

type Fade = "loading" | "loaded" | "instant";

/**
 * Responsive photo: the browser picks the smallest variant that fits (srcset/sizes),
 * with the tiny blurred placeholder showing underneath until it loads, then the photo
 * sharpens in (data-fade, styled in globals.css). Photos already in the cache show at once.
 * Plain <img> on purpose: variants are pre-generated, so Next's image optimizer isn't needed.
 */
export function PhotoImageClient({ photo, sizes, className, style, priority }: PhotoImageProps) {
  const fallback = photo.sources[Math.min(1, photo.sources.length - 1)]; // medium if available
  const ref = useRef<HTMLImageElement>(null);
  const [fade, setFade] = useState<Fade>("loading");

  // Loaded before React hydrated (cached, or a fast connection): no onLoad will come.
  useEffect(() => {
    if (ref.current?.complete) setFade("instant");
  }, []);

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={ref}
      src={fallback?.src}
      srcSet={toSrcSet(photo.sources)}
      sizes={sizes}
      width={photo.width}
      height={photo.height}
      alt={photo.alt}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : undefined}
      decoding="async"
      data-fade={fade}
      onLoad={() => setFade((f) => (f === "loading" ? "loaded" : f))}
      onError={() => setFade("instant")}
      className={className}
      style={{
        ...(photo.placeholder
          ? { backgroundImage: `url(${photo.placeholder})`, backgroundSize: "cover", backgroundPosition: "center" }
          : {}),
        ...style,
      }}
    />
  );
}
