import { z } from "zod";
import { BLOCK_TYPES, LAYOUT_TYPES, PAGE_GRID, PAGE_GUIDES, PAGE_TEMPLATES } from "./types";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const gridInt = z.number().int().min(0).max(10_000).nullable();

const cellSchema = z.object({
  id: z.string().min(1).max(64),
  photoId: z.string().nullable(),
  text: z.string().max(5_000).optional(),
  x: z.number().int().min(0).max(PAGE_GRID.cols - 1),
  y: z.number().int().min(0).max(PAGE_GRID.rows - 1),
  w: z.number().int().min(1).max(PAGE_GRID.cols),
  h: z.number().int().min(1).max(PAGE_GRID.rows),
});

export const blockDataSchema = z
  .object({
    template: z.enum(PAGE_TEMPLATES).optional(),
    heading: z.string().max(500).optional(),
    fit: z.enum(["cover", "contain"]).optional(),
    cells: z.array(cellSchema).max(24).optional(),
    focus: z.record(z.string().max(64), z.tuple([z.number().min(0).max(100), z.number().min(0).max(100)])).optional(),
    text: z.string().max(20_000).optional(),
    caption: z.string().max(2_000).optional(),
    size: z.enum(["normal", "wide", "full"]).optional(),
    photoIds: z.array(z.string()).max(12).optional(),
    lat: z.number().min(-90).max(90).optional(),
    lng: z.number().min(-180).max(180).optional(),
    zoom: z.number().min(1).max(19).optional(),
    markers: z
      .array(z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180), label: z.string().max(200).optional() }))
      .max(100)
      .optional(),
    date: day.optional(),
    label: z.string().max(200).optional(),
    auto: z.boolean().optional(),
  })
  .strip();

export const blockSchema = z.object({
  id: z.string().min(1).max(64),
  type: z.enum(BLOCK_TYPES),
  photoId: z.string().nullable(),
  data: blockDataSchema,
  gridX: gridInt,
  gridY: gridInt,
  gridW: gridInt,
  gridH: gridInt,
});

export const layoutOptionsSchema = z
  .object({
    gap: z.number().int().min(0).max(64).optional(),
    rowHeight: z.number().int().min(120).max(600).optional(),
    columnWidth: z.number().int().min(160).max(800).optional(),
    gridColumns: z.number().int().min(4).max(24).optional(),
    pageGuide: z.enum(PAGE_GUIDES).nullable().optional(),
    paper: z.enum(["light", "dark"]).optional(),
  })
  .strip();

export const albumStateSchema = z.object({
  title: z.string().trim().min(1).max(200),
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and dashes").max(80),
  description: z.string().max(5_000).nullable(),
  location: z.string().max(200).nullable(),
  startDate: day.nullable(),
  endDate: day.nullable(),
  coverPhotoId: z.string().nullable(),
  isPublished: z.boolean(),
  showInAlbums: z.boolean(),
  mapLat: z.number().min(-90).max(90).nullable(),
  mapLng: z.number().min(-180).max(180).nullable(),
  layoutType: z.enum(LAYOUT_TYPES),
  layoutOptions: layoutOptionsSchema,
  blocks: z.array(blockSchema).max(2_000),
});
