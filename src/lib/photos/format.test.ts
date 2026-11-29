import { describe, expect, it } from "vitest";
import { formatCamera, formatDateRange, formatSettings, formatTakenDate, toSrcSet } from "./format";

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

describe("formatDateRange", () => {
  it("compacts ranges", () => {
    expect(formatDateRange("2024-07-15", "2024-07-22")).toBe("July 15 – 22, 2024");
    expect(formatDateRange("2024-07-30", "2024-08-02")).toBe("July 30 – August 2, 2024");
    expect(formatDateRange("2023-12-30", "2024-01-02")).toBe("Dec 30, 2023 – Jan 2, 2024");
  });
  it("handles single and missing dates", () => {
    expect(formatDateRange("2024-07-15", null)).toBe("July 15, 2024");
    expect(formatDateRange("2024-07-15", "2024-07-15")).toBe("July 15, 2024");
    expect(formatDateRange(null, null)).toBeNull();
  });
});

describe("toSrcSet", () => {
  it("uses real widths", () => {
    expect(toSrcSet([{ src: "a.webp", width: 400 }, { src: "b.webp", width: 1200 }])).toBe("a.webp 400w, b.webp 1200w");
  });
});
