import type { PhotoExif } from "./types";

/** takenAt is wall-clock-as-UTC, so always format in UTC to show the local capture time. */
export function formatTakenDate(iso: string, withTime = false): string {
  return new Date(iso).toLocaleString("en", {
    day: "numeric",
    month: "long",
    year: "numeric",
    ...(withTime ? { hour: "numeric", minute: "2-digit" } : {}),
    timeZone: "UTC",
  });
}

/** "Fujifilm X-T5", without repeating the make when the model already includes it. */
export function formatCamera(exif: Pick<PhotoExif, "cameraMake" | "cameraModel">): string | null {
  const { cameraMake: make, cameraModel: model } = exif;
  if (!model) return make ?? null;
  if (!make) return model;
  const brand = make.split(/\s+/)[0];
  if (model.toLowerCase().startsWith(brand.toLowerCase())) return model;
  return `${titleCase(brand)} ${model}`;
}

const titleCase = (s: string) => (s === s.toUpperCase() ? s[0] + s.slice(1).toLowerCase() : s);

/** "35mm · f/1.8 · 1/250 · ISO 200" */
export function formatSettings(exif: PhotoExif): string | null {
  const parts = [
    exif.focalLength ? `${Math.round(exif.focalLength)}mm` : null,
    exif.aperture ? `f/${Number(exif.aperture.toFixed(1))}` : null,
    exif.shutter,
    exif.iso ? `ISO ${exif.iso}` : null,
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : null;
}

/** Build an <img srcset> string from variant sources. */
export function toSrcSet(sources: { src: string; width: number }[]): string {
  return sources.map((s) => `${s.src} ${s.width}w`).join(", ");
}
