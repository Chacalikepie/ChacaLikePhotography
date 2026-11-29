import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { addPhotoBlocks, insertDayMarkers, makeBlock } from "@/lib/albums/blocks";
import { LAYOUT_TYPES, type AlbumState, type PhotoMap } from "@/lib/albums/types";
import type { PublicPhoto } from "@/lib/photos/types";
import { LayoutRenderer } from "./LayoutRenderer";
import { keepWithNext } from "./StoryLayout";

const photo = (id: string, w: number, h: number, day: number): PublicPhoto => ({
  id, title: null, caption: `Caption ${id}`, alt: `Alt ${id}`, width: w, height: h, placeholder: null,
  takenAt: `2024-07-${String(day).padStart(2, "0")}T10:00:00.000Z`,
  sources: [400, 1200, 2400].map((s) => ({ src: `https://cdn.test/${id}/${s}.webp`, width: s, height: Math.round((s * h) / w) })),
  exif: { cameraMake: null, cameraModel: null, lens: null, focalLength: null, aperture: null, shutter: null, iso: null },
});

const photos: PhotoMap = Object.fromEntries(
  [photo("a", 3000, 2000, 15), photo("b", 2000, 3000, 15), photo("c", 3000, 3000, 16), photo("d", 4000, 2000, 17)].map((p) => [p.id, p]),
);

function album(layoutType: AlbumState["layoutType"]): Pick<AlbumState, "layoutType" | "layoutOptions" | "blocks"> {
  let blocks = addPhotoBlocks([], ["a", "b", "c"]);
  blocks = [
    makeBlock("HEADING", { data: { text: "Our trip" } }),
    ...blocks,
    makeBlock("TEXT", { data: { text: "First paragraph.\n\nSecond paragraph." } }),
    makeBlock("PHOTO_GROUP", { data: { photoIds: ["d"], caption: "Group" } }),
    makeBlock("MAP", { data: { lat: 35, lng: 135, zoom: 6, markers: [{ lat: 35, lng: 135, label: "Kyoto" }] } }),
    makeBlock("DIVIDER"),
  ];
  blocks = insertDayMarkers(blocks, Object.fromEntries(Object.values(photos).map((p) => [p.id, p.takenAt])));
  return { layoutType, layoutOptions: {}, blocks };
}

describe("LayoutRenderer", () => {
  for (const layout of LAYOUT_TYPES) {
    it(`${layout} renders on the web`, () => {
      const html = renderToString(<LayoutRenderer album={album(layout)} photos={photos} />);
      expect(html).toContain("https://cdn.test/a/");
    });

    it(`${layout} renders for print`, () => {
      const html = renderToString(<LayoutRenderer album={album(layout)} photos={photos} print={{ widthMm: 186, heightMm: 273 }} />);
      expect(html).toContain("https://cdn.test/a/");
      expect(html).not.toContain('href="/photo/'); // no links in a PDF
    });
  }

  it("STORY shows text, day markers and captions", () => {
    const html = renderToString(<LayoutRenderer album={album("STORY")} photos={photos} />);
    expect(html).toContain("Our trip");
    expect(html).toContain("Second paragraph.");
    expect(html).toContain("Day 1");
    expect(html).toContain("Day 3");
    expect(html).toContain("Caption a");
  });

  it("STORY keeps headings and day markers with the block after them", () => {
    const blocks = album("STORY").blocks;
    for (const group of keepWithNext(blocks)) {
      // Only the last block in a group may be a non-heading/marker; headings never end a group
      // unless they're the very last block.
      group.slice(0, -1).forEach((b) => expect(["HEADING", "DATE_MARKER"]).toContain(b.type));
    }
    const firstGroup = keepWithNext(blocks)[0];
    expect(firstGroup.map((b) => b.type)).toEqual(["HEADING", "DATE_MARKER", "PHOTO"]);
  });

  it("FULL_BLEED print puts one photo per page", () => {
    const html = renderToString(<LayoutRenderer album={album("FULL_BLEED")} photos={photos} print={{ widthMm: 186, heightMm: 273 }} />);
    expect(html.match(/class="print-page/g)).toHaveLength(4);
  });

  it("skips photos that are hidden (missing from the map)", () => {
    const { d: _hidden, ...visible } = photos;
    void _hidden;
    const html = renderToString(<LayoutRenderer album={album("JUSTIFIED")} photos={visible} />);
    expect(html).not.toContain("https://cdn.test/d/");
  });

  it("says when an album is empty", () => {
    const html = renderToString(<LayoutRenderer album={{ layoutType: "MASONRY", layoutOptions: {}, blocks: [] }} photos={{}} />);
    expect(html).toContain("This album is empty");
  });
});
