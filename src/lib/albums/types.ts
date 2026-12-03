// Client-safe album shapes, shared by the editor, the public pages and the print route.
import type { PublicPhoto } from "@/lib/photos/types";

export const LAYOUT_TYPES = ["JUSTIFIED", "MASONRY", "SLIDESHOW", "FULL_BLEED", "CUSTOM_GRID", "STORY"] as const;
export type LayoutType = (typeof LAYOUT_TYPES)[number];

export const BLOCK_TYPES = ["PHOTO", "PHOTO_GROUP", "TEXT", "HEADING", "MAP", "DIVIDER", "DATE_MARKER", "PAGE"] as const;
export type BlockType = (typeof BLOCK_TYPES)[number];

export const LAYOUT_INFO: Record<LayoutType, { label: string; description: string }> = {
  JUSTIFIED: { label: "Justified rows", description: "Rows that fill the width; every photo keeps its shape." },
  MASONRY: { label: "Masonry", description: "Columns of photos, Pinterest-style." },
  SLIDESHOW: { label: "Slideshow", description: "One photo at a time with thumbnails." },
  FULL_BLEED: { label: "Full bleed", description: "Each photo full width, one after another." },
  CUSTOM_GRID: { label: "Custom grid", description: "Drag and resize photos and text on a grid." },
  STORY: { label: "Story", description: "A book: one page at a time, each with its own template." },
};

export type MapMarker = { lat: number; lng: number; label?: string };

/** Page templates for Story (book) albums. */
export const PAGE_TEMPLATES = ["COVER", "SPLIT", "SPLIT_REVERSE", "FULL", "TILES", "GRID", "MAP", "TEXT"] as const;
export type PageTemplate = (typeof PAGE_TEMPLATES)[number];

export const PAGE_TEMPLATE_INFO: Record<PageTemplate, { label: string; description: string; maxPhotos: number }> = {
  COVER: { label: "Cover", description: "Title, dates and place over a photo", maxPhotos: 1 },
  SPLIT: { label: "Story", description: "Photo left, text right", maxPhotos: 1 },
  SPLIT_REVERSE: { label: "Story (mirrored)", description: "Text left, photo right", maxPhotos: 1 },
  FULL: { label: "One image", description: "A single photo fills the page", maxPhotos: 1 },
  TILES: { label: "Picture tiles", description: "2–8 photos arranged for you", maxPhotos: 8 },
  GRID: { label: "Custom grid", description: "Place and size photos yourself", maxPhotos: 12 },
  MAP: { label: "Map", description: "A full-page map with markers", maxPhotos: 0 },
  TEXT: { label: "Text", description: "Heading and text only", maxPhotos: 0 },
};

/** A photo or text box on a GRID page, on a 12 × 8 grid (square cells on a 3:2 page). */
export type PageCell = { id: string; photoId: string | null; text?: string; x: number; y: number; w: number; h: number };
export const PAGE_GRID = { cols: 12, rows: 8 } as const;

export type BlockData = {
  template?: PageTemplate; // PAGE
  heading?: string; // PAGE
  fit?: "cover" | "contain"; // PAGE (FULL): crop to fill, or show the whole photo
  cells?: PageCell[]; // PAGE (GRID)
  focus?: Record<string, [number, number]>; // PAGE: crop position (object-position %) per photo id
  text?: string; // TEXT, HEADING, PAGE body
  caption?: string; // PHOTO, PHOTO_GROUP
  size?: "normal" | "wide" | "full"; // PHOTO in stories
  photoIds?: string[]; // PHOTO_GROUP, PAGE
  lat?: number; // MAP centre
  lng?: number;
  zoom?: number;
  markers?: MapMarker[];
  date?: string; // DATE_MARKER, PAGE: YYYY-MM-DD
  label?: string; // DATE_MARKER, PAGE: day label, e.g. "Day 2"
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

export const PAGE_GUIDES = ["A4", "LETTER", "SQUARE_8", "SQUARE_12", "LANDSCAPE_12X8", "A3"] as const;
export type PageSizeKey = (typeof PAGE_GUIDES)[number];

export type LayoutOptions = {
  gap?: number; // px between photos
  rowHeight?: number; // JUSTIFIED target row height
  columnWidth?: number; // MASONRY min column width
  gridColumns?: number; // CUSTOM_GRID columns (default 12)
  pageGuide?: PageSizeKey | null; // CUSTOM_GRID: show page breaks for this print size
  paper?: "light" | "dark"; // STORY: page colour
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
  /** Listed on the Albums page, the home page and the footer (off: e.g. a trip only on Travel). */
  showInAlbums: boolean;
  /** Pin on the Travel map (both set, or both null). */
  mapLat: number | null;
  mapLng: number | null;
};

export type AlbumState = AlbumDetails & {
  layoutType: LayoutType;
  layoutOptions: LayoutOptions;
  blocks: AlbumBlock[];
};

export type PhotoMap = Record<string, PublicPhoto>;
