import { describe, expect, it } from "vitest";
import { formatShutter, parseExifDate, resolveTakenAt, toWallClock } from "./exif";

describe("parseExifDate", () => {
  it("parses EXIF format as wall-clock UTC", () => {
    expect(parseExifDate("2024:07:15 14:05:30")?.toISOString()).toBe("2024-07-15T14:05:30.000Z");
  });
  it("accepts ISO-ish and missing seconds", () => {
    expect(parseExifDate("2024-07-15T14:05")?.toISOString()).toBe("2024-07-15T14:05:00.000Z");
  });
  it("rejects zeroed and junk values", () => {
    expect(parseExifDate("0000:00:00 00:00:00")).toBeNull();
    expect(parseExifDate("garbage")).toBeNull();
    expect(parseExifDate(undefined)).toBeNull();
    expect(parseExifDate(12345)).toBeNull();
  });
});

describe("toWallClock", () => {
  it("shifts an instant to the uploader's local time", () => {
    // 2024-07-15T05:00Z in Tokyo (UTC+9, offset -540) is 14:00 local.
    const d = toWallClock(Date.UTC(2024, 6, 15, 5, 0), -540);
    expect(d.toISOString()).toBe("2024-07-15T14:00:00.000Z");
  });
});

describe("resolveTakenAt", () => {
  const exif = new Date("2024-01-01T10:00:00Z");
  const file = new Date("2024-02-01T10:00:00Z");
  const upload = new Date("2024-03-01T10:00:00Z");

  it("prefers EXIF", () => {
    expect(resolveTakenAt({ exif, fileLastModified: file, uploadedAt: upload })).toEqual({ takenAt: exif, takenAtSource: "EXIF" });
  });
  it("falls back to file date", () => {
    expect(resolveTakenAt({ exif: null, fileLastModified: file, uploadedAt: upload })).toEqual({ takenAt: file, takenAtSource: "FILE" });
  });
  it("falls back to upload time", () => {
    expect(resolveTakenAt({ exif: null, fileLastModified: null, uploadedAt: upload })).toEqual({ takenAt: upload, takenAtSource: "UPLOAD" });
  });
});

describe("formatShutter", () => {
  it("formats fractions and long exposures", () => {
    expect(formatShutter(0.004)).toBe("1/250");
    expect(formatShutter(2.5)).toBe("2.5s");
    expect(formatShutter(0)).toBeNull();
  });
});
