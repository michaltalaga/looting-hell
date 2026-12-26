import type { MusterChoiceModel } from "../../application/view/viewModel";
import type { CampSetting } from "../camp/campScene";
import { lineUpCard } from "../camp/lineUpCard";
import { el } from "../dom/elements";
import { withGold } from "../dom/goldText";
import type { MusterPlace, MusterView, MusterViewMaker } from "./musterView";

interface Card {
  /** What the card tells, so that one that tells the same is kept. */
  readonly key: string;
  readonly button: HTMLButtonElement;
}

/** The band as the camp's line-up of tall cards: for a browser that draws no 3D. */
export const musterCards: MusterViewMaker = (setting, place) => new MusterCards(setting, place);

class MusterCards implements MusterView {
  readonly element = el("div", { className: "muster-view in-cards line-up", attrs: { "data-view": "cards", "data-state": "ready" } });
  private readonly setting: CampSetting;
  private readonly place: MusterPlace;
  /** By fighter: kept as they are picked, so that a click doesn't make every picture flicker. */
  private cards = new Map<string, Card>();

  constructor(setting: CampSetting, place: MusterPlace) {
    this.setting = setting;
    this.place = place;
  }

  show(choices: readonly MusterChoiceModel[]): void {
    const before = this.cards;
    this.cards = new Map(choices.map((choice) => [choice.fighterId, this.cardOf(choice, before.get(choice.fighterId))]));
    const buttons = [...this.cards.values()].map(({ button }) => button);
    if (buttons.length !== this.element.children.length || buttons.some((button, index) => button !== this.element.children[index])) this.element.replaceChildren(...buttons);
  }

  setOut(): Promise<void> {
    return Promise.resolve();
  }

  dispose(): void {
    this.element.remove();
  }

  private cardOf(choice: MusterChoiceModel, kept: Card | undefined): Card {
    const { fighterId, checked, enabled, note, wage, recruitId, lastingInjuries, figure, recovering, level, wounds } = choice;
    const lined = { id: fighterId, recruitId, lastingInjuries, figure, recovering, level, wounds };
    const key = JSON.stringify([lined, note, wage]);
    const card = kept?.key === key ? kept : { key, button: lineUpCard(this.setting, lined, () => this.place.press(choice)) };
    if (card !== kept) card.button.append(el("span", { className: note ? "muster-stays" : "muster-wage" }, ...withGold(note ?? wage)));
    card.button.classList.toggle("going", checked);
    card.button.setAttribute("aria-pressed", String(checked));
    card.button.disabled = !enabled;
    return card;
  }
}
