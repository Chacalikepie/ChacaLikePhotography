import { describe, expect, it } from "vitest";
import { formatCamera, formatSettings, formatTakenDate, toSrcSet } from "./format";

const exif = { cameraMake: null, cameraModel: null, lens: null, focalLength: null, aperture: null, shutter: null, iso: null };

describe("formatCamera", () => {
  it("avoids repeating the brand", () => {
    expect(formatCamera({ cameraMake: "Canon", cameraModel: "Canon EOS R5" })).toBe("Canon EOS R5");
    expect(formatCamera({ cameraMake: "NIKON CORPORATION", cameraModel: "NIKON Z 6" })).toBe("NIKON Z 6");
  });
  it("adds a tidied brand when the model lacks it", () => {
    expect(formatCamera({ cameraMake: "FUJIFILM", cameraModel: "X-T5" })).toBe("Fujifilm X-T5");
    expect(formatCamera({ cameraMake: "SONY", cameraModel: "ILCE-7M4" })).toBe("Sony ILCE-7M4");
  });
  it("handles missing parts", () => {
    expect(formatCamera({ cameraMake: null, cameraModel: "X100V" })).toBe("X100V");
    expect(formatCamera({ cameraMake: null, cameraModel: null })).toBeNull();
  });
});

describe("formatSettings", () => {
  it("joins present values", () => {
    expect(formatSettings({ ...exif, focalLength: 35.0, aperture: 1.8, shutter: "1/250", iso: 200 })).toBe(
      "35mm · f/1.8 · 1/250 · ISO 200",
    );
  });
  it("returns null with nothing to show", () => {
    expect(formatSettings(exif)).toBeNull();
  });
});

describe("formatTakenDate", () => {
  it("shows the wall-clock date regardless of server timezone", () => {
    expect(formatTakenDate("2024-01-31T23:30:00.000Z")).toBe("January 31, 2024");
  });
});

describe("toSrcSet", () => {
  it("uses real widths", () => {
    expect(toSrcSet([{ src: "a.webp", width: 400 }, { src: "b.webp", width: 1200 }])).toBe("a.webp 400w, b.webp 1200w");
  });
});
