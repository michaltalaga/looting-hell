import type { MusterChoiceModel } from "../../application/view/viewModel";
import type { CampSetting } from "../camp/campScene";
import { lineUpCard } from "../camp/lineUpCard";
import type { PieceOf } from "../ui/piece";
import { box, line } from "../ui/pieces";
import type { MusterPlace, MusterView, MusterViewMaker } from "./musterView";

/** The band as the camp's line-up of tall cards: for a browser that draws no 3D. */
export const musterCards: MusterViewMaker = (setting, place) => new MusterCards(setting, place);

class MusterCards implements MusterView {
  private readonly setting: CampSetting;
  private readonly place: MusterPlace;
  private choices: readonly MusterChoiceModel[] = [];

  constructor(setting: CampSetting, place: MusterPlace) {
    this.setting = setting;
    this.place = place;
  }

  get piece(): PieceOf<"part"> {
    return box({ name: "muster-view in-cards line-up", marks: { view: "cards", state: "ready" } }, ...this.choices.map((choice) => this.cardOf(choice)));
  }

  show(choices: readonly MusterChoiceModel[]): void {
    this.choices = choices;
  }

  setOut(): Promise<void> {
    return Promise.resolve();
  }

  dispose(): void {
    // Cards are gone as soon as they aren't shown.
  }

  private cardOf(choice: MusterChoiceModel): PieceOf<"button"> {
    const { fighterId, checked, enabled, note, wage } = choice;
    const pressed = { press: () => this.place.press(choice), enabled, isOn: checked };
    return lineUpCard(this.setting, { ...choice, id: fighterId }, pressed, checked ? "going" : "", line({ name: note ? "muster-stays" : "muster-wage" }, note ?? wage));
  }
}
