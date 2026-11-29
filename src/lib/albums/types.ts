// Client-safe album shapes, shared by the editor, the public pages and the print route.
import type { PublicPhoto } from "@/lib/photos/types";

export const LAYOUT_TYPES = ["JUSTIFIED", "MASONRY", "SLIDESHOW", "FULL_BLEED", "CUSTOM_GRID", "STORY"] as const;
export type LayoutType = (typeof LAYOUT_TYPES)[number];

export const BLOCK_TYPES = ["PHOTO", "PHOTO_GROUP", "TEXT", "HEADING", "MAP", "DIVIDER", "DATE_MARKER"] as const;
export type BlockType = (typeof BLOCK_TYPES)[number];

export const LAYOUT_INFO: Record<LayoutType, { label: string; description: string }> = {
  JUSTIFIED: { label: "Justified rows", description: "Rows that fill the width; every photo keeps its shape." },
  MASONRY: { label: "Masonry", description: "Columns of photos, Pinterest-style." },
  SLIDESHOW: { label: "Slideshow", description: "One photo at a time with thumbnails." },
  FULL_BLEED: { label: "Full bleed", description: "Each photo full width, one after another." },
  CUSTOM_GRID: { label: "Custom grid", description: "Drag and resize photos and text on a grid." },
  STORY: { label: "Story", description: "Photos mixed with headings, text, maps and day markers." },
};

export type MapMarker = { lat: number; lng: number; label?: string };

export type BlockData = {
  text?: string; // TEXT, HEADING
  caption?: string; // PHOTO, PHOTO_GROUP
  size?: "normal" | "wide" | "full"; // PHOTO in stories
  photoIds?: string[]; // PHOTO_GROUP
  lat?: number; // MAP centre
  lng?: number;
  zoom?: number;
  markers?: MapMarker[];
  date?: string; // DATE_MARKER, YYYY-MM-DD
  label?: string; // DATE_MARKER, e.g. "Day 2"
  auto?: boolean; // DATE_MARKER created by "insert day markers"
};

export type AlbumBlock = {
  id: string;
  type: BlockType;
  photoId: string | null;
  data: BlockData;
  gridX: number | null;
  gridY: number | null;
  gridW: number | null;
  gridH: number | null;
};

export const PAGE_GUIDES = ["A4", "LETTER", "SQUARE_8", "SQUARE_12", "A3"] as const;
export type PageSizeKey = (typeof PAGE_GUIDES)[number];

export type LayoutOptions = {
  gap?: number; // px between photos
  rowHeight?: number; // JUSTIFIED target row height
  columnWidth?: number; // MASONRY min column width
  gridColumns?: number; // CUSTOM_GRID columns (default 12)
  pageGuide?: PageSizeKey | null; // CUSTOM_GRID: show page breaks for this print size
};

export type AlbumDetails = {
  title: string;
  slug: string;
  description: string | null;
  location: string | null;
  startDate: string | null; // YYYY-MM-DD
  endDate: string | null;
  coverPhotoId: string | null;
  isPublished: boolean;
};

export type AlbumState = AlbumDetails & {
  layoutType: LayoutType;
  layoutOptions: LayoutOptions;
  blocks: AlbumBlock[];
};

export type PhotoMap = Record<string, PublicPhoto>;
