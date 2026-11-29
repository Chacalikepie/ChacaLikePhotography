import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { readMetadata } from "./exif";
import { generateImages } from "./variants";

// A real JPEG made with sharp: 3000x2000, EXIF orientation 6 (needs a 90° turn),
// with camera + capture-date EXIF.
async function makeJpeg() {
  return sharp({ create: { width: 3000, height: 2000, channels: 3, background: "#3366aa" } })
    .withExif({
      IFD0: { Make: "TestCam", Model: "Model X" },
      IFD2: { DateTimeOriginal: "2024:07:15 14:05:30", ISO: "200" },
    })
    .withMetadata({ orientation: 6 }) // sharp ignores Orientation passed via withExif
    .jpeg()
    .toBuffer();
}

describe("generateImages", () => {
  it("makes upright, size-capped variants and a placeholder", async () => {
    const out = await generateImages(await makeJpeg());

    // Orientation 6 means the upright photo is portrait.
    expect(out.width).toBe(2000);
    expect(out.height).toBe(3000);

    const thumb = out.variants.find((v) => v.size === "thumb")!;
    expect(Math.max(thumb.width, thumb.height)).toBe(400);
    expect(thumb.height).toBeGreaterThan(thumb.width);

    const large = out.variants.filter((v) => v.size === "large");
    expect(large.map((v) => v.format).sort()).toEqual(["avif", "webp"]);
    expect(Math.max(large[0].width, large[0].height)).toBe(2400);

    expect(out.placeholder).toMatch(/^data:image\/webp;base64,/);
  }, 30_000);

  it("never enlarges small images", async () => {
    const small = await sharp({ create: { width: 300, height: 200, channels: 3, background: "#000" } }).png().toBuffer();
    const out = await generateImages(small);
    expect(out.variants.every((v) => v.width === 300 && v.height === 200)).toBe(true);
  });
});

describe("readMetadata", () => {
  it("reads capture date and camera from EXIF", async () => {
    const meta = await readMetadata(await makeJpeg());
    expect(meta.takenAtExif?.toISOString()).toBe("2024-07-15T14:05:30.000Z");
    expect(meta.cameraMake).toBe("TestCam");
    expect(meta.cameraModel).toBe("Model X");
  });

  it("returns nulls when there is no EXIF", async () => {
    const png = await sharp({ create: { width: 10, height: 10, channels: 3, background: "#fff" } }).png().toBuffer();
    const meta = await readMetadata(png);
    expect(meta.takenAtExif).toBeNull();
    expect(meta.cameraMake).toBeNull();
  });
});
