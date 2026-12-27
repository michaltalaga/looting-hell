import type { Choice, ChoiceOption } from "../../application/options/choiceOption";
import type { Unsubscribe } from "../../domain/ports/eventBus";
import { el } from "../dom/elements";
import { markChosen, optionSwitch } from "../dom/optionSwitch";

/** An option that is one of a few with names, such as how fast fighters move in battle: its heading, and the few side by side. */
export class ChoicePanel<Each extends Choice & { readonly name: string }> {
  readonly element: HTMLElement;
  private readonly stopListening: Unsubscribe;

  constructor(heading: string, option: ChoiceOption<Each>) {
    const offered = optionSwitch(heading, option.offered, option.chosen.id, (id) => option.choose(id));
    this.element = el("div", { className: "choice-panel" }, el("span", {}, heading), offered);
    this.stopListening = option.listen(({ id }) => markChosen(offered, id));
  }

  dispose(): void {
    this.stopListening();
  }
}
