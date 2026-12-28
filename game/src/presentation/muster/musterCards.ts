import type { MusterChoiceModel } from "../../application/view/viewModel";
import type { CampSetting } from "../camp/campScene";
import { lineUpCard } from "../camp/lineUpCard";
import { el } from "../dom/elements";
import { PageSurface } from "../dom/ui/pageSurface";
import type { PieceOf } from "../ui/piece";
import { line } from "../ui/pieces";
import type { MusterPlace, MusterView, MusterViewMaker } from "./musterView";

/** The band as the camp's line-up of tall cards: for a browser that draws no 3D. */
export const musterCards: MusterViewMaker = (setting, place) => new MusterCards(setting, place);

class MusterCards implements MusterView {
  readonly element = el("div", { className: "muster-view in-cards line-up", attrs: { "data-view": "cards", "data-state": "ready" } });
  private readonly cards = new PageSurface(this.element);
  private readonly setting: CampSetting;
  private readonly place: MusterPlace;

  constructor(setting: CampSetting, place: MusterPlace) {
    this.setting = setting;
    this.place = place;
  }

  show(choices: readonly MusterChoiceModel[]): void {
    this.cards.show(...choices.map((choice) => this.cardOf(choice)));
  }

  setOut(): Promise<void> {
    return Promise.resolve();
  }

  dispose(): void {
    this.cards.remove();
    this.element.remove();
  }

  private cardOf(choice: MusterChoiceModel): PieceOf<"button"> {
    const { fighterId, checked, enabled, note, wage } = choice;
    const pressed = { press: () => this.place.press(choice), enabled, isOn: checked };
    return lineUpCard(this.setting, { ...choice, id: fighterId }, pressed, checked ? "going" : "", line({ name: note ? "muster-stays" : "muster-wage" }, note ?? wage));
  }
}
