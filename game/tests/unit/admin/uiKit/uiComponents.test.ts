import { describe, expect, it } from "vitest";
import { UI_COMPONENTS, uiComponentOf } from "../../../../admin/lootingHell/uiKit/uiComponents.ts";

const WINDOW = { id: "window", name: "Window", description: "a wide rectangle ", madeOf: "sheet", scaling: "nine-slice", shape: "rectangle", width: 256, height: 128, cornerWidth: 90, cornerHeight: 40, reach: 6, states: { hover: true, pressed: false, disabled: true } };

describe("the UI component catalogue", () => {
  it("gives a new component a free id and a size and corners that can be made", () => {
    const blank = UI_COMPONENTS.schema.blank([{ id: "cursor" }], "Cursor");
    expect(blank["id"]).toBe("cursor-2");
    expect(() => uiComponentOf({ ...blank, description: "a cursor" })).not.toThrow();
  });

  it("reads a component's record, with only the looks it has", () => {
    expect(uiComponentOf(WINDOW)).toEqual({ id: "window", description: "a wide rectangle", madeOf: "sheet", scaling: "nine-slice", shape: "rectangle", width: 256, height: 128, cornerWidth: 90, cornerHeight: 40, reach: 6, dye: null, states: ["hover", "disabled"] });
    expect(uiComponentOf({ ...WINDOW, dye: "#ac7a2e" }).dye).toBe("#ac7a2e");
  });

  it("ignores the corners of a piece that isn't cut into nine parts, and reads missing looks as none", () => {
    expect(uiComponentOf({ ...WINDOW, scaling: "whole", cornerWidth: 9999, cornerHeight: null, states: null })).toMatchObject({ cornerWidth: 0, cornerHeight: 0, states: [] });
  });

  it("gives an arrow no corners, as nothing is written on it and it is never stretched", () => {
    expect(uiComponentOf({ ...WINDOW, madeOf: "pointer", scaling: "fixed", shape: "arrow" })).toMatchObject({ scaling: "fixed", shape: "arrow", cornerWidth: 0, cornerHeight: 0 });
  });

  it.each([
    ["not an object", []],
    ["no description", { ...WINDOW, description: "" }],
    ["an unknown way to fit", { ...WINDOW, scaling: "stretchy" }],
    ["an unknown outline", { ...WINDOW, shape: "star" }],
    ["a size out of range", { ...WINDOW, width: 4096 }],
    ["a size that isn't whole", { ...WINDOW, height: 12.5 }],
    ["corners that meet in the middle", { ...WINDOW, cornerHeight: 64 }],
    ["an unknown material", { ...WINDOW, madeOf: "cheese" }],
    ["a dye that is no colour", { ...WINDOW, dye: "yellow" }],
    ["a reach that isn't a size", { ...WINDOW, reach: -1 }],
  ])("refuses a component with %s", (_what, record) => {
    expect(() => uiComponentOf(record)).toThrow();
  });
});
