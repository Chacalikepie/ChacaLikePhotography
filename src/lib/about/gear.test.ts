import { describe, expect, it } from "vitest";
import { cameraLabel, tidyMake } from "./gear";

describe("gear names", () => {
  it("tidies makers' company names", () => {
    expect(tidyMake("NIKON CORPORATION")).toBe("Nikon");
    expect(tidyMake("OLYMPUS IMAGING CORP.")).toBe("Olympus");
    expect(tidyMake("Canon")).toBe("Canon");
    expect(tidyMake("SONY")).toBe("Sony");
    expect(tidyMake("FUJIFILM")).toBe("Fujifilm");
  });

  it("names the camera once", () => {
    expect(cameraLabel("Canon", "Canon EOS R7")).toBe("Canon EOS R7");
    expect(cameraLabel("NIKON CORPORATION", "NIKON Z 6")).toBe("Nikon Z 6");
    expect(cameraLabel("SONY", "ILCE-7M4")).toBe("Sony ILCE-7M4");
    expect(cameraLabel("Apple", "iPhone 15 Pro")).toBe("Apple iPhone 15 Pro");
    expect(cameraLabel(null, "X100V")).toBe("X100V");
    expect(cameraLabel(null, null)).toBeNull();
  });
});
