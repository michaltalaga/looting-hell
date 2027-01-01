import type { WarbandType } from "../../src/domain/model/warband.ts";
import { button, h } from "../editor/view/dom.ts";

/** The warbands to choose from, side by side. */
export class WarbandChoice {
  readonly element = h("div", { className: "warbands", attrs: { role: "group", "aria-label": "Warband" } });
  private readonly warbands: readonly WarbandType[];
  private readonly onChoose: (warband: WarbandType) => void;

  constructor(warbands: readonly WarbandType[], onChoose: (warband: WarbandType) => void) {
    this.warbands = warbands;
    this.onChoose = onChoose;
  }

  /** Shows which is chosen, and whether another may be now. */
  draw(chosen: WarbandType, canChoose: boolean): void {
    this.element.replaceChildren(...this.warbands.map((one) => {
      const choose = button(one.name, () => this.onChoose(one), { attrs: { "aria-pressed": String(one === chosen) } });
      choose.disabled = !canChoose;
      return choose;
    }));
  }
}
