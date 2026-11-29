"use server";

import { z } from "zod";
import { getPublicPhotosPage, PHOTO_PAGE_SIZE } from "./public";

// Public (no login): only ever returns public, processed photos.
const filtersSchema = z.object({
  tag: z.string().max(100).optional(),
  year: z.number().int().min(1800).max(3000).optional(),
  favourites: z.boolean().optional(),
  sort: z.enum(["newest", "oldest"]).optional(),
});

/** Next page of photos for the Photos page's infinite scroll. */
export async function loadMorePublicPhotos(filters: z.infer<typeof filtersSchema>, offset: number) {
  const f = filtersSchema.parse(filters);
  const o = z.number().int().min(0).max(1_000_000).parse(offset);
  return getPublicPhotosPage(f, o, PHOTO_PAGE_SIZE);
}
