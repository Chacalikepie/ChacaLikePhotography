import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { addPhotoBlocks, makeBlock } from "@/lib/albums/blocks";
import { convertToBook, makePage } from "@/lib/albums/book";
import { LAYOUT_TYPES, type AlbumState, type PhotoMap } from "@/lib/albums/types";
import type { PublicPhoto } from "@/lib/photos/types";
import { LayoutRenderer } from "./LayoutRenderer";

const photo = (id: string, w: number, h: number, day: number): PublicPhoto => ({
  id, title: null, caption: `Caption ${id}`, alt: `Alt ${id}`, width: w, height: h, placeholder: null,
  takenAt: `2024-07-${String(day).padStart(2, "0")}T10:00:00.000Z`,
  sources: [400, 1200, 2400].map((s) => ({ src: `https://cdn.test/${id}/${s}.webp`, width: s, height: Math.round((s * h) / w) })),
  exif: { cameraMake: null, cameraModel: null, lens: null, focalLength: null, aperture: null, shutter: null, iso: null },
});

const photos: PhotoMap = Object.fromEntries(
  [photo("a", 3000, 2000, 15), photo("b", 2000, 3000, 15), photo("c", 3000, 3000, 16), photo("d", 4000, 2000, 17)].map((p) => [p.id, p]),
);

const takenAt = Object.fromEntries(Object.values(photos).map((p) => [p.id, p.takenAt]));

function album(layoutType: AlbumState["layoutType"]): Pick<AlbumState, "layoutType" | "layoutOptions" | "blocks" | "title"> {
  let blocks = [
    ...addPhotoBlocks([], ["a", "b", "c", "d"]),
    makeBlock("TEXT", { data: { text: "A note" }, gridX: 0, gridY: 8, gridW: 12, gridH: 2 }),
  ];
  if (layoutType === "STORY") {
    blocks = convertToBook(blocks, takenAt, null);
    blocks.push(
      makePage("TEXT", { heading: "Our trip", text: "First paragraph.\n\nSecond paragraph." }),
      makePage("GRID", { photoIds: ["a", "b"], cells: [{ id: "c1", photoId: "a", x: 0, y: 0, w: 8, h: 8 }, { id: "c2", photoId: "b", x: 8, y: 0, w: 4, h: 8 }] }),
      makePage("MAP", { heading: "Where we went", lat: 35, lng: 135, zoom: 6, markers: [{ lat: 35, lng: 135, label: "Kyoto" }] }),
    );
  }
  return { layoutType, layoutOptions: {}, blocks, title: "Summer by the sea" };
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

  it("STORY renders a book: cover title, day markers, text and grid pages", () => {
    const html = renderToString(<LayoutRenderer album={album("STORY")} photos={photos} embedded />);
    expect(html).toContain("Summer by the sea"); // cover uses the album title
    expect(html).toContain("Day 1");
    expect(html).toContain("Day 3");
    expect(html).toContain("Second paragraph.");
    expect(html).toContain("https://cdn.test/d/");
  });

  it("STORY only shows a date as part of a day marker", () => {
    const page = (data: Parameters<typeof makePage>[1]) =>
      renderToString(
        <LayoutRenderer
          album={{ layoutType: "STORY", layoutOptions: {}, blocks: [makePage("TEXT", { heading: "Notes", ...data })], title: "T" }}
          photos={photos}
          embedded
        />,
      );
    expect(page({ date: "2024-07-15" })).not.toContain("July 15, 2024"); // no marker → no date
    expect(page({ label: "Day 1", date: "2024-07-15" })).toContain("July 15, 2024");
    expect(page({ label: "Day 1" })).toContain("Day 1"); // a marker without a date is fine
  });

  it("STORY prints one book page per PDF page", () => {
    const a = album("STORY");
    const pages = a.blocks.filter((b) => b.type === "PAGE").length;
    const html = renderToString(<LayoutRenderer album={a} photos={photos} print={{ widthMm: 304.8, heightMm: 203.2 }} />);
    expect(html.match(/class="print-page"/g)).toHaveLength(pages);
  });

  it("STORY works for albums that have no pages yet", () => {
    const html = renderToString(
      <LayoutRenderer album={{ layoutType: "STORY", layoutOptions: {}, blocks: addPhotoBlocks([], ["a", "d"]), title: "T" }} photos={photos} />,
    );
    expect(html).toContain("Day 1");
    expect(html).toContain("Page 1 of 3"); // cover + one story page per day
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
