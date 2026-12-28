import type { Drawn as DrawnPiece } from "../../../ui/piece";
import type { Drawer } from "../drawn";

/** What draws itself on a page: in an element of its own, which is there once, or, given a way to make one, in another at each place it is shown. */
export class OnPage implements DrawnPiece {
  readonly isDrawn = true;
  /** The element for one place. */
  readonly make: () => Element;

  constructor(element: Element | (() => Element)) {
    this.make = typeof element === "function" ? element : () => element;
  }
}

export const drawDrawing: Drawer<"drawing"> = (piece) => {
  let { what } = piece;
  let element = (what as OnPage).make();
  return {
    get nodes() {
      return [element];
    },
    show(now) {
      if (now.what === what) return;
      ({ what } = now);
      const next = (what as OnPage).make();
      element.replaceWith(next);
      element = next;
    },
    leave: () => undefined,
  };
};
