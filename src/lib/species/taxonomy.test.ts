import { describe, expect, it } from "vitest";
import { birdByCode, ebirdOrder, searchBirds } from "./ebird";
import {
  compareAlphabetical, compareTaxonomic, ebirdPosition, groupBySlug, groupFromClass, type SortableSpecies,
} from "./taxonomy";

const table = ebirdOrder;
const sp = (commonName: string, p: Partial<SortableSpecies> = {}): SortableSpecies => ({
  commonName, group: "OTHER", taxonOrder: null, family: null, ebirdOrder: null, ...p,
});

describe("groupFromClass", () => {
  it("maps iNaturalist classes to groups", () => {
    expect(groupFromClass("Aves")).toBe("BIRDS");
    expect(groupFromClass("Mammalia")).toBe("MAMMALS");
    expect(groupFromClass("Actinopterygii")).toBe("FISH");
    expect(groupFromClass("Elasmobranchii")).toBe("FISH");
    expect(groupFromClass("Insecta")).toBe("INSECTS");
    expect(groupFromClass("Malacostraca")).toBe("OTHER"); // crabs
    expect(groupFromClass(null)).toBe("OTHER");
  });
  it("reads group slugs from the URL", () => {
    expect(groupBySlug("birds")).toBe("BIRDS");
    expect(groupBySlug("nope")).toBeUndefined();
    expect(groupBySlug(undefined)).toBeUndefined();
  });
});

describe("ebirdPosition", () => {
  it("puts ducks before herons before warblers", () => {
    const mallard = ebirdPosition(table, "Anas platyrhynchos", "Anatidae")!;
    const egret = ebirdPosition(table, "Ardea alba", "Ardeidae")!;
    const yellowrump = ebirdPosition(table, "Setophaga coronata", "Parulidae")!;
    expect(mallard).toBeLessThan(egret);
    expect(egret).toBeLessThan(yellowrump);
  });
  it("sorts a subspecies as its species", () => {
    expect(ebirdPosition(table, "Ardea alba egretta", "Ardeidae")).toBe(table.species["Ardea alba"]);
  });
  it("puts an unknown name at the end of its family", () => {
    const pos = ebirdPosition(table, "Ardea imaginaria", "Ardeidae")!;
    const herons = Object.entries(table.species).filter(([n]) => n.startsWith("Ardea ")).map(([, v]) => v);
    expect(pos).toBeGreaterThan(Math.max(...herons));
    expect(pos).toBeLessThan(Math.min(...Object.values(table.families).filter((n) => n > table.families.Ardeidae)));
  });
  it("gives up without a known name or family", () => {
    expect(ebirdPosition(table, "Foo bar", "Foobaridae")).toBeNull();
    expect(ebirdPosition(table, null, null)).toBeNull();
  });
});

describe("compareTaxonomic", () => {
  it("orders by group, then field-guide order for birds, then order/family/name for others", () => {
    const list = [
      sp("Bobcat", { group: "MAMMALS", taxonOrder: "Carnivora", family: "Felidae" }),
      sp("Yellow-rumped Warbler", { group: "BIRDS", ebirdOrder: 30000 }),
      sp("Mystery bird", { group: "BIRDS" }),
      sp("Mallard", { group: "BIRDS", ebirdOrder: 300 }),
      sp("Coyote", { group: "MAMMALS", taxonOrder: "Carnivora", family: "Canidae" }),
      sp("Mule Deer", { group: "MAMMALS", taxonOrder: "Artiodactyla", family: "Cervidae" }),
      sp("Western Fence Lizard", { group: "REPTILES", taxonOrder: "Squamata" }),
      sp("Some critter"),
    ];
    expect(list.sort(compareTaxonomic).map((s) => s.commonName)).toEqual([
      "Mallard", "Yellow-rumped Warbler", "Mystery bird",
      "Mule Deer", "Coyote", "Bobcat",
      "Western Fence Lizard",
      "Some critter",
    ]);
  });
  it("sorts A–Z ignoring case", () => {
    expect([sp("snowy Egret"), sp("Bobcat"), sp("anna's Hummingbird")].sort(compareAlphabetical).map((s) => s.commonName))
      .toEqual(["anna's Hummingbird", "Bobcat", "snowy Egret"]);
  });
});

describe("eBird birds", () => {
  const names = (q: string) => searchBirds(q).map((b) => b.commonName);

  it("looks birds up by eBird code, with eBird's names and checklist place", () => {
    expect(birdByCode("grbher3")).toMatchObject({
      commonName: "Great Blue Heron", scientificName: "Ardea herodias", taxonOrder: "Pelecaniformes", family: "Ardeidae", bandingCode: "GBHE",
    });
    expect(birdByCode("nope")).toBeNull();
  });
  it("finds by banding code, eBird code, start of name, words and scientific name", () => {
    expect(names("GBHE")[0]).toBe("Great Blue Heron");
    expect(names("grbher3")[0]).toBe("Great Blue Heron");
    expect(names("great blue her")[0]).toBe("Great Blue Heron");
    expect(names("gr blu her")).toContain("Great Blue Heron");
    expect(names("ardea herod")[0]).toBe("Great Blue Heron");
    expect(names("annas hum")[0]).toBe("Anna's Hummingbird"); // punctuation doesn't matter
    expect(names("Anna’s")).toContain("Anna's Hummingbird"); // curly apostrophe
  });
  it("needs at least two characters", () => {
    expect(searchBirds("g")).toEqual([]);
  });
});
