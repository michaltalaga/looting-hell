// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { elementOf } from "../../../../src/presentation/dom/ui/pageSurface";
import { pointsMeter } from "../../../../src/presentation/ui/parts/pointsMeter";

/** What each point of a turn is shown as: left, about to be spent or gone. */
const pipsOf = (left: number, whole: number, spends: number) => [...elementOf(pointsMeter({ left, whole }, spends)).querySelectorAll(".point-pip")].map(({ classList }) => (classList.contains("gone") ? "gone" : classList.contains("spent-next") ? "spends" : "left"));

describe("a fighter's action points", () => {
  it("are a pip for each of a whole turn, those a click would take told apart from those left and those gone", () => {
    expect(pipsOf(6, 6, 0)).toEqual(["left", "left", "left", "left", "left", "left"]);
    expect(pipsOf(4, 6, 3)).toEqual(["left", "spends", "spends", "spends", "gone", "gone"]);
    expect(pipsOf(0, 2, 0)).toEqual(["gone", "gone"]);
  });

  it("say how many are left in a number beside their sign, and in words to whoever can't see them", () => {
    const meter = elementOf(pointsMeter({ left: 4, whole: 6 }, 1));
    expect(meter.querySelector(".num")?.textContent).toBe("4");
    expect(meter.getAttribute("aria-label")).toBe("4 of 6 action points");
  });
});
