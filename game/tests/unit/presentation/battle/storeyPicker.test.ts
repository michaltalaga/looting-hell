// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import type { Turned } from "../../../../src/presentation/battle/shownStorey";
import { ROOFS } from "../../../../src/presentation/battle/shownStorey";
import { StoreyPicker } from "../../../../src/presentation/battle/tactics/storeyPicker";

const pickerFor = () => {
  const chosen: Turned[] = [];
  const picker = new StoreyPicker((turned) => chosen.push(turned));
  return { picker, chosen, buttons: () => [...picker.element.querySelectorAll("button")] };
};

describe("the picker of a house's floors", () => {
  it("has one for each, as they lie under their roofs, and shows which is seen", () => {
    const { picker, buttons } = pickerFor();
    picker.show([ROOFS, 1, 0, -1], ROOFS);
    expect(buttons().map((one) => one.getAttribute("aria-pressed"))).toEqual(["true", "false", "false", "false"]);
    picker.show([ROOFS, 1, 0, -1], -1);
    expect(buttons().map((one) => one.getAttribute("aria-pressed"))).toEqual(["false", "false", "false", "true"]);
  });

  it("turns to the one clicked", () => {
    const { picker, chosen, buttons } = pickerFor();
    picker.show([ROOFS, 1, 0, -1], 0);
    for (const one of buttons()) one.click();
    expect(chosen).toEqual([ROOFS, 1, 0, -1]);
  });

  it("isn't there where there are no houses", () => {
    const { picker, buttons } = pickerFor();
    picker.show([1, 0], 0);
    picker.show([], ROOFS);
    expect(buttons()).toEqual([]);
  });

  it("leaves its buttons alone while nothing changes, so that a click isn't lost", () => {
    const { picker, buttons } = pickerFor();
    picker.show([1, 0], 0);
    const before = buttons();
    picker.show([1, 0], 0);
    expect(buttons()).toEqual(before);
    expect(buttons()[0]).toBe(before[0]);
  });
});
