import type { PaceOption } from "../../application/options/paceOption";
import type { Unsubscribe } from "../../domain/ports/eventBus";
import { el } from "../dom/elements";
import { markChosen, optionSwitch } from "../dom/optionSwitch";

const HEADING = "Movement speed in battle";

/** How fast fighters move in battle: the paces side by side. */
export class PacePanel {
  readonly element: HTMLElement;
  private readonly stopListening: Unsubscribe;

  constructor(option: PaceOption) {
    const paces = optionSwitch(HEADING, option.paces, option.chosen.id, (id) => option.choose(id));
    this.element = el("div", { className: "pace-panel" }, el("span", {}, HEADING), paces);
    this.stopListening = option.listen(({ id }) => markChosen(paces, id));
  }

  dispose(): void {
    this.stopListening();
  }
}
