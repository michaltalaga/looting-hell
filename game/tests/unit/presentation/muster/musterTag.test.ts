// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import type { MusterChoiceModel } from "../../../../src/application/view/viewModel";
import { MusterTag } from "../../../../src/presentation/muster/musterTag";
import { choice, hurt } from "./musterModels";

const pressed: MusterChoiceModel[] = [];
const tagOf = (model: MusterChoiceModel) => new MusterTag(model, (each) => pressed.push(each));

describe("the tag of somebody to pick", () => {
  it("tells who they are, what sending them costs and what they can do", () => {
    const { button } = tagOf(choice("a"));
    expect(button.getAttribute("aria-pressed")).toBe("false");
    expect(button.querySelector(".muster-word")?.textContent).toBe("Stays");
    const tip = button.querySelector('[role="tooltip"]')!;
    for (const told of ["Fighter a", "Rioter", "Level 1", "unhurt", "Ladle", "+9 gold"]) expect(tip.textContent).toContain(told);
    expect(tip.querySelectorAll(".muster-stats .green")).toHaveLength(1);
  });

  it("shows their wage once they go, and hands over the choice as it is now when clicked", () => {
    pressed.length = 0;
    const tag = tagOf(choice("a"));
    const going = choice("a", { checked: true });
    tag.tell(going);
    expect(tag.button.classList.contains("going")).toBe(true);
    expect(tag.button.getAttribute("aria-pressed")).toBe("true");
    expect(tag.button.querySelector(".muster-word")?.textContent).toBe("+9 gold");
    tag.button.click();
    expect(pressed).toEqual([going]);
  });

  it("says why somebody hurt stays, who can't be clicked", () => {
    const { button } = tagOf(hurt("b"));
    expect(button.disabled).toBe(true);
    expect(button.querySelector(".muster-word")?.textContent).toBe("Misses 1 mission");
    expect(button.querySelector('[role="tooltip"]')?.textContent).toContain("deep wounds");
  });

  it("is left as it is while nothing about them changes, so that a tooltip being read stays", () => {
    const tag = tagOf(choice("a"));
    const tip = tag.button.querySelector('[role="tooltip"]');
    tag.tell(choice("a"));
    expect(tag.button.querySelector('[role="tooltip"]')).toBe(tip);
  });
});
