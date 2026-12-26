// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { InkCheckbox } from "../../../../src/presentation/dom/inkCheckbox";
import { TallySlider } from "../../../../src/presentation/dom/tallySlider";

/** How many strokes are counted off in each drawing, in ink and in pixel art, and whether those are the first ones. */
const countedIn = ({ element }: TallySlider) =>
  [...element.querySelectorAll(".tally-strokes")].map((svg) => {
    const counted = [...svg.children].map((stroke) => stroke.classList.contains("counted"));
    return { counted: counted.filter(Boolean).length, inARow: counted.lastIndexOf(true) + 1 === counted.filter(Boolean).length };
  });
const both = (counted: number) => [{ counted, inARow: true }, { counted, inARow: true }];

describe("a tally slider", () => {
  it("counts off as many strokes as its value says, in every drawing of it", () => {
    const slider = new TallySlider(100);
    expect(countedIn(slider)).toEqual(both(0));
    for (const [value, strokes] of [[100, 20], [35, 7], [5, 1], [0, 0]] as const) {
      slider.show(value);
      expect(slider.input.valueAsNumber).toBe(value);
      expect(countedIn(slider)).toEqual(both(strokes));
    }
  });

  it("counts along while the player moves it, a stroke at a time", () => {
    const slider = new TallySlider(40);
    expect(slider.input.step, "each stroke is 2 of 40").toBe("2");
    slider.input.value = "14";
    slider.input.dispatchEvent(new Event("input"));
    expect(countedIn(slider)).toEqual(both(7));
  });

  it("draws a stroke otherwise once it is counted, and as before once it no longer is", () => {
    const slider = new TallySlider(100);
    const drawn = () => [...slider.element.querySelectorAll(".tally-strokes path")].map((path) => path.getAttribute("d"));
    const before = drawn();
    slider.show(100);
    expect(drawn().filter((d, i) => d === before[i])).toEqual([]);
    slider.show(0);
    expect(drawn()).toEqual(before);
  });
});

describe("an inked checkbox", () => {
  it("tells of the player's ticks, and not of what is set from elsewhere", () => {
    const change = vi.fn();
    const { element, input } = new InkCheckbox(change);
    document.body.append(element);
    input.click();
    input.click();
    expect(change.mock.calls).toEqual([[true], [false]]);
    input.checked = true;
    expect(change).toHaveBeenCalledTimes(2);
  });
});
