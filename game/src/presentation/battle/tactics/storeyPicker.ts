import type { Level } from "../../../domain/battle/storeys";
import { button, el } from "../../dom/elements";
import "./storeyPicker.css";

/** What each storey of a house is called. */
const NAMES: ReadonlyMap<Level, string> = new Map([[1, "Upper floor"], [0, "Ground"], [-1, "Cellar"]]);

/** The storeys of a board's houses, one over the other as they lie, to turn to another than the one shown. A board without any but the ground has none of it. */
export class StoreyPicker {
  readonly element = el("div", { className: "storey-picker", attrs: { role: "group", "aria-label": "Which floor is shown", "data-testid": "storeys" } });
  private readonly choose: (level: Level) => void;
  private drawn = "";

  constructor(choose: (level: Level) => void) {
    this.choose = choose;
    // A click leaves the keys with the board.
    this.element.addEventListener("mousedown", (event) => event.preventDefault());
  }

  /** `levels` come from the highest down. */
  show(levels: readonly Level[], shown: Level): void {
    const key = `${levels.join()} ${shown}`;
    if (key === this.drawn) return;
    this.drawn = key;
    this.element.replaceChildren(...(levels.length > 1 ? levels.map((level) => this.storey(level, level === shown)) : []));
  }

  private storey(level: Level, isShown: boolean): HTMLElement {
    return button("other", { attrs: { "aria-pressed": String(isShown), title: "Page Up and Page Down turn to the floor above and below" }, onClick: () => this.choose(level) }, NAMES.get(level) ?? `Floor ${level}`);
  }
}

/** Points to a storey over the one shown, or under it, where somebody is whom the board doesn't show now. */
export function storeyArrow(isAbove: boolean): HTMLElement {
  return el("span", { className: `storey-arrow ${isAbove ? "above" : "below"}`, attrs: { role: "img", "aria-label": isAbove ? "On a floor above:" : "On a floor below:" } });
}
