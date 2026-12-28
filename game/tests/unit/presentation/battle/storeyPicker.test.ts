// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import type { Turned } from "../../../../src/presentation/battle/shownStorey";
import { ROOFS } from "../../../../src/presentation/battle/shownStorey";
import { storeyPicker } from "../../../../src/presentation/battle/tactics/storeyPicker";
import { PageSurface } from "../../../../src/presentation/dom/ui/pageSurface";

const pickerFor = () => {
  const chosen: Turned[] = [];
  const page = document.createElement("div");
  const surface = new PageSurface(page);
  const show = (turns: readonly Turned[], shown: Turned) => surface.show(storeyPicker(turns, shown, (turned) => chosen.push(turned)));
  return { show, chosen, buttons: () => [...page.querySelectorAll("button")] };
};

describe("the picker of a house's floors", () => {
  it("has one for each, as they lie under their roofs, and shows which is seen", () => {
    const { show, buttons } = pickerFor();
    show([ROOFS, 1, 0, -1], ROOFS);
    expect(buttons().map((one) => one.getAttribute("aria-pressed"))).toEqual(["true", "false", "false", "false"]);
    show([ROOFS, 1, 0, -1], -1);
    expect(buttons().map((one) => one.getAttribute("aria-pressed"))).toEqual(["false", "false", "false", "true"]);
  });

  it("turns to the one clicked", () => {
    const { show, chosen, buttons } = pickerFor();
    show([ROOFS, 1, 0, -1], 0);
    for (const one of buttons()) one.click();
    expect(chosen).toEqual([ROOFS, 1, 0, -1]);
  });

  it("isn't there where there are no houses", () => {
    const { show, buttons } = pickerFor();
    show([1, 0], 0);
    show([], ROOFS);
    expect(buttons()).toEqual([]);
  });

  it("leaves its buttons alone while nothing changes, so that a click isn't lost", () => {
    const { show, buttons } = pickerFor();
    show([1, 0], 0);
    const before = buttons();
    show([1, 0], 0);
    expect(buttons()).toEqual(before);
    expect(buttons()[0]).toBe(before[0]);
  });
});
