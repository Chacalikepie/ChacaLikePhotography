import type { CSSProperties } from "react";
import { toSrcSet } from "@/lib/photos/format";
import type { PublicPhoto } from "@/lib/photos/types";

type Props = {
  photo: Pick<PublicPhoto, "alt" | "sources" | "placeholder" | "width" | "height">;
  /** The <img sizes> hint, e.g. "(min-width: 1024px) 50vw, 100vw". */
  sizes: string;
  className?: string;
  style?: CSSProperties;
  priority?: boolean;
};

/**
 * Responsive photo: the browser picks the smallest variant that fits (srcset/sizes),
 * with the tiny blurred placeholder showing underneath until it loads.
 * Plain <img> on purpose: variants are pre-generated, so Next's image optimizer isn't needed.
 */
export function PhotoImage({ photo, sizes, className, style, priority }: Props) {
  const fallback = photo.sources[Math.min(1, photo.sources.length - 1)]; // medium if available
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={fallback?.src}
      srcSet={toSrcSet(photo.sources)}
      sizes={sizes}
      width={photo.width}
      height={photo.height}
      alt={photo.alt}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : undefined}
      decoding="async"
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
