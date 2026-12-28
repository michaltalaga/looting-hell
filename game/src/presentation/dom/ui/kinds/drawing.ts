import type { Drawn as DrawnPiece } from "../../../ui/piece";
import type { Drawer } from "../drawn";

/** What draws itself on a page, in an element of its own. */
export class OnPage implements DrawnPiece {
  readonly isDrawn = true;
  readonly element: Element;

  constructor(element: Element) {
    this.element = element;
  }
}

export const drawDrawing: Drawer<"drawing"> = (piece) => {
  const elementIn = ({ what }: typeof piece) => (what as OnPage).element;
  let element = elementIn(piece);
  return {
    get nodes() {
      return [element];
    },
    show(now) {
      const next = elementIn(now);
      if (next === element) return;
      element.replaceWith(next);
      element = next;
    },
    leave: () => undefined,
  };
};
