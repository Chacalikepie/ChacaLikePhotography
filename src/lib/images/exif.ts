import exifr from "exifr";

export type PhotoMetadata = {
  takenAtExif: Date | null;
  cameraMake: string | null;
  cameraModel: string | null;
  lens: string | null;
  focalLength: number | null;
  aperture: number | null;
  shutter: string | null;
  iso: number | null;
  lat: number | null;
  lng: number | null;
};

/**
 * Capture times are stored as "wall clock" values in UTC fields: a photo taken at
 * 14:05 local time in Tokyo is stored as 14:05Z. EXIF dates carry no timezone, and
 * this keeps "which day/month was it taken" the same wherever the server runs.
 */
export function parseExifDate(value: unknown): Date | null {
  if (typeof value !== "string") return null;
  const m = value.trim().match(/^(\d{4})[:-](\d{2})[:-](\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/);
  if (!m) return null;
  const [, y, mo, d, h, mi, s] = m.map(Number);
  if (y < 1900 || mo < 1 || mo > 12 || d < 1 || d > 31) return null; // e.g. "0000:00:00 00:00:00"
  const date = new Date(Date.UTC(y, mo - 1, d, h, mi, s || 0));
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Convert a real instant (e.g. file lastModified) to wall-clock-as-UTC using the uploader's offset. */
export function toWallClock(epochMs: number, tzOffsetMinutes: number): Date {
  // getTimezoneOffset() is minutes *behind* UTC (UTC+9 → -540).
  return new Date(epochMs - tzOffsetMinutes * 60_000);
}

export type TakenAt = { takenAt: Date; takenAtSource: "EXIF" | "FILE" | "UPLOAD" };

/** EXIF capture date → file lastModified → upload time. */
export function resolveTakenAt(opts: {
  exif: Date | null;
  fileLastModified: Date | null;
  uploadedAt: Date;
}): TakenAt {
  if (opts.exif) return { takenAt: opts.exif, takenAtSource: "EXIF" };
  if (opts.fileLastModified) return { takenAt: opts.fileLastModified, takenAtSource: "FILE" };
  return { takenAt: opts.uploadedAt, takenAtSource: "UPLOAD" };
}

export function formatShutter(exposure: unknown): string | null {
  if (typeof exposure !== "number" || exposure <= 0) return null;
  if (exposure >= 1) return `${Number(exposure.toFixed(1))}s`;
  return `1/${Math.round(1 / exposure)}`;
}

const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);

export async function readMetadata(buffer: Buffer): Promise<PhotoMetadata> {
  // reviveValues: false keeps dates as raw strings so we control timezone handling.
  const tags = (await exifr
    .parse(buffer, { tiff: true, exif: true, gps: false, xmp: false, reviveValues: false })
    .catch(() => null)) as Record<string, unknown> | null;
  const gps = await exifr.gps(buffer).catch(() => null);

  const t = tags ?? {};
  return {
    takenAtExif:
      parseExifDate(t.DateTimeOriginal) ?? parseExifDate(t.CreateDate) ?? parseExifDate(t.DateTimeDigitized),
    cameraMake: str(t.Make),
    cameraModel: str(t.Model),
    lens: str(t.LensModel),
    focalLength: num(t.FocalLength),
    aperture: num(t.FNumber),
    shutter: formatShutter(t.ExposureTime),
    iso: num(t.ISO) ?? num(t.ISOSpeedRatings),
    lat: num(gps?.latitude),
    lng: num(gps?.longitude),
  };
}
