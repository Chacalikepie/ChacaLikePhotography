import { describe, expect, it } from "vitest";
import { albumAccessToken, isValidAccessToken, photoIdsOfAlbums } from "./lock";

describe("album access tokens", () => {
  it("accepts the token made from the current password hash", () => {
    const t = albumAccessToken("a1", "$2a$10$hash");
    expect(isValidAccessToken("a1", "$2a$10$hash", t)).toBe(true);
  });

  it("rejects missing, wrong-album and old-password tokens", () => {
    const t = albumAccessToken("a1", "$2a$10$hash");
    expect(isValidAccessToken("a1", "$2a$10$hash", undefined)).toBe(false);
    expect(isValidAccessToken("a2", "$2a$10$hash", t)).toBe(false);
    expect(isValidAccessToken("a1", "$2a$10$changed", t)).toBe(false);
    expect(isValidAccessToken("a1", "$2a$10$hash", "garbage")).toBe(false);
  });
});

describe("photoIdsOfAlbums", () => {
  it("collects covers, photo blocks, story page photos and grid cells", () => {
    const ids = photoIdsOfAlbums([
      {
        coverPhotoId: "c",
        blocks: [
          { photoId: "p1", data: {} },
          { photoId: null, data: { photoIds: ["p2", "p3"] } },
          { photoId: null, data: { cells: [{ photoId: "p4" }, {}] } },
          { photoId: null, data: null },
        ],
      },
      { coverPhotoId: null, blocks: [{ photoId: "p1", data: {} }] },
    ]);
    expect(ids.sort()).toEqual(["c", "p1", "p2", "p3", "p4"]);
  });
});
