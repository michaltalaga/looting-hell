// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { noDragging } from "../../../../src/presentation/dom/noDragging";

/** Whether a drag begun on this element goes on. */
function dragged(element: HTMLElement): boolean {
  document.body.replaceChildren(element);
  return element.dispatchEvent(new Event("dragstart", { bubbles: true, cancelable: true }));
}

describe("a page of the game", () => {
  noDragging(document);

  it("lets no picture, link or anything else on it be dragged away", () => {
    for (const tag of ["img", "a", "article"]) expect(dragged(document.createElement(tag))).toBe(false);
  });

  it("leaves fields the player types in as they are", () => {
    for (const tag of ["input", "textarea"]) expect(dragged(document.createElement(tag))).toBe(true);
  });
});
