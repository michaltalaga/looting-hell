// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { woundMeter } from "../../../../src/presentation/battle/battleViewport";

describe("a fighter's wounds", () => {
  it("are a dot each while few: full for those left, hollow for those lost", () => {
    const meter = woundMeter(2, 3);
    expect(meter.querySelectorAll(".wound-dot")).toHaveLength(3);
    expect(meter.querySelectorAll(".wound-dot.lost")).toHaveLength(1);
    expect(meter.querySelector(".wound-bar")).toBeNull();
    expect(meter.getAttribute("aria-label")).toBe("2 of 3 wounds");
  });

  it("are the number left beside a bar filled as far as they go once there are many, never drawn past empty", () => {
    const meter = woundMeter(7, 28);
    expect(meter.querySelectorAll(".wound-dot")).toHaveLength(0);
    expect(meter.querySelector(".wound-count")?.textContent).toBe("7");
    expect(meter.querySelector<HTMLElement>(".wound-fill")?.style.width).toBe("25%");
    expect(meter.getAttribute("aria-label")).toBe("7 of 28 wounds");
    expect(woundMeter(-3, 28).querySelector<HTMLElement>(".wound-fill")?.style.width).toBe("0%");
  });
});
