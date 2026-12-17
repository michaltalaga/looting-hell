import { describe, expect, it } from "vitest";
import { UI_COMPONENTS, uiComponentOf } from "../../../../admin/lootingHell/uiKit/uiComponents.ts";

const WINDOW = { id: "window", name: "Window", description: "a window frame ", scaling: "nine-slice", shape: "rectangle", width: 256, height: 128, border: 40, states: { hover: true, pressed: false, disabled: true } };

describe("the UI component catalogue", () => {
  it("gives a new component a free id and a size and border that can be made", () => {
    const blank = UI_COMPONENTS.schema.blank([{ id: "cursor" }], "Cursor");
    expect(blank["id"]).toBe("cursor-2");
    expect(() => uiComponentOf({ ...blank, description: "a cursor" })).not.toThrow();
  });

  it("reads a component's record, with only the looks it has", () => {
    expect(uiComponentOf(WINDOW)).toEqual({ id: "window", description: "a window frame", scaling: "nine-slice", shape: "rectangle", width: 256, height: 128, border: 40, states: ["hover", "disabled"] });
  });

  it("ignores the border of a piece that isn't cut into nine parts, and reads missing looks as none", () => {
    expect(uiComponentOf({ ...WINDOW, scaling: "whole", border: 9999, states: null })).toMatchObject({ border: 0, states: [] });
  });

  it.each([
    ["not an object", []],
    ["no description", { ...WINDOW, description: "" }],
    ["an unknown way to fit", { ...WINDOW, scaling: "stretchy" }],
    ["an unknown outline", { ...WINDOW, shape: "star" }],
    ["a size out of range", { ...WINDOW, width: 4096 }],
    ["a size that isn't whole", { ...WINDOW, height: 12.5 }],
    ["a border that meets in the middle", { ...WINDOW, border: 64 }],
  ])("refuses a component with %s", (_what, record) => {
    expect(() => uiComponentOf(record)).toThrow();
  });
});
