import { describe, expect, it } from "vitest";
import { folderTitle } from "./folderTitle";

describe("folderTitle", () => {
  it("splits camel case and dates", () => {
    expect(folderTitle("BurkeLake-Feb28")).toEqual({ title: "Burke Lake, Feb 28", location: "Burke Lake" });
    expect(folderTitle("RooseveltIsland-Nov1")).toEqual({ title: "Roosevelt Island, Nov 1", location: "Roosevelt Island" });
  });
  it("keeps acronyms and plain names", () => {
    expect(folderTitle("LA-June")).toEqual({ title: "LA, June", location: "LA" });
    expect(folderTitle("Japan")).toEqual({ title: "Japan", location: "Japan" });
    expect(folderTitle("E2E Trip")).toEqual({ title: "E2E Trip", location: "E2E Trip" });
  });
  it("gives Misc no location", () => {
    expect(folderTitle("Misc")).toEqual({ title: "Misc", location: null });
  });
});
