import type { ChoiceOption } from "../../application/options/choiceOption";
import type { LookChoice } from "../../application/options/gameLook";
import type { Unsubscribe } from "../../domain/ports/eventBus";
import { el } from "../dom/elements";
import { lookCard, markLookCard } from "../dom/lookCard";
import "./lookPanel.css";

const HEADING = "Look of the game";

/** The choice of how the whole game is drawn: a card for each look, with a picture in it. It shows what was chosen elsewhere too. */
export class LookPanel {
  readonly element: HTMLElement;
  private readonly cards: ReadonlyMap<string, HTMLElement>;
  private readonly stopListening: Unsubscribe;

  constructor(option: ChoiceOption<LookChoice>) {
    this.cards = new Map(option.offered.map((look) => [look.id, lookCard(look, look === option.chosen, (id) => option.choose(id))]));
    this.element = el(
      "div",
      { className: "look-panel", attrs: { role: "group", "aria-label": HEADING } },
      el("span", { attrs: { "aria-hidden": "true" } }, HEADING),
      el("div", { className: "look-panel-cards" }, ...this.cards.values()),
    );
    this.stopListening = option.listen(({ id: chosen }) => {
      for (const [id, card] of this.cards) markLookCard(card, id === chosen);
    });
  }

  dispose(): void {
    this.stopListening();
  }
}
