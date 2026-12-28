import { button, el } from "../../dom/elements";
import type { Turned } from "../shownStorey";
import { ROOFS } from "../shownStorey";
import "./storeyPicker.css";

/** What each storey of a house is called, and its roof. */
const NAMES: ReadonlyMap<Turned, string> = new Map<Turned, string>([[ROOFS, "Roofs"], [1, "Upper floor"], [0, "Ground"], [-1, "Cellar"]]);

/** The storeys of a board's houses under their roofs, one over the other as they lie, to turn all houses to one: what lies over it comes off them. A board without houses has none of it. */
export class StoreyPicker {
  readonly element = el("div", { className: "storey-picker", attrs: { role: "group", "aria-label": "Which floor is shown", "data-testid": "storeys" } });
  private readonly choose: (turned: Turned) => void;
  private drawn = "";

  constructor(choose: (turned: Turned) => void) {
    this.choose = choose;
    // A click leaves the keys with the board.
    this.element.addEventListener("mousedown", (event) => event.preventDefault());
  }

  /** `turns` come from the top down. */
  show(turns: readonly Turned[], shown: Turned): void {
    const key = `${turns.join()} ${shown}`;
    if (key === this.drawn) return;
    this.drawn = key;
    this.element.replaceChildren(...turns.map((turned) => this.storey(turned, turned === shown)));
  }

  private storey(turned: Turned, isShown: boolean): HTMLElement {
    return button("other", { attrs: { "aria-pressed": String(isShown), title: "Takes off the houses what is over this. Ctrl and the wheel, or Page Up and Page Down, turn to the floor above and below" }, onClick: () => this.choose(turned) }, NAMES.get(turned) ?? `Floor ${turned}`);
  }
}

/** Points to a storey over the one shown, or under it, where somebody is whom the board doesn't show now. */
export function storeyArrow(isAbove: boolean): HTMLElement {
  return el("span", { className: `storey-arrow ${isAbove ? "above" : "below"}`, attrs: { role: "img", "aria-label": isAbove ? "On a floor above:" : "On a floor below:" } });
}
