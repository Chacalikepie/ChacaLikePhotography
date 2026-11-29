import { z } from "zod";

// sharp's prebuilt binaries can decode these. (HEIC isn't included; export as JPEG first.)
export const ACCEPTED_TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/tiff": "tif",
  "image/avif": "avif",
} as const;

export const MAX_UPLOAD_BYTES = 200 * 1024 * 1024;

const contentType = z.enum(Object.keys(ACCEPTED_TYPES) as [keyof typeof ACCEPTED_TYPES]);
const sha256 = z.string().regex(/^[a-f0-9]{64}$/);

export const presignSchema = z.object({
  filename: z.string().min(1).max(255),
  contentType,
  size: z.number().int().positive().max(MAX_UPLOAD_BYTES),
  hash: sha256,
});

export const completeSchema = z.object({
  key: z.string().regex(/^originals\/[a-f0-9-]{36}\.[a-z]+$/),
  filename: z.string().min(1).max(255),
  contentType,
  hash: sha256,
  lastModified: z.number().int().nonnegative().optional(),
  tzOffsetMinutes: z.number().int().min(-900).max(900).optional(),
});
