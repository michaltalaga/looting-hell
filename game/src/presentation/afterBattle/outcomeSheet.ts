import type { AftermathScreenModel } from "../../application/view/viewModel";
import type { MissionBoardView } from "../dom/board/missionBoardView";
import { el } from "../dom/elements";

type Outcome = Pick<AftermathScreenModel, "mission" | "outcome" | "title" | "summary" | "fellLabel" | "discovery" | "succession">;

/** The mission's sheet, as it hung beside the band while a team was picked, on which it is now written what came of it. */
export class OutcomeSheet {
  readonly element = el("aside", { className: "quest-beside after-battle-side", attrs: { "aria-label": "The mission", "data-testid": "mission-outcome" } });
  private readonly model: Outcome;
  private readonly quests: Pick<MissionBoardView, "outcome">;
  private readonly told: HTMLElement;

  constructor(model: Outcome, quests: Pick<MissionBoardView, "outcome">) {
    this.model = model;
    this.quests = quests;
    this.told = el(
      "div",
      { className: "quest-outcome" },
      el("h1", { className: `outcome-${model.outcome}` }, model.title),
      el("p", { className: "quest-tale" }, model.summary),
      el("p", {}, model.fellLabel),
      model.discovery && el("p", { className: "quest-discovery", attrs: { "data-testid": "discovery" } }, model.discovery),
    );
  }

  /** Writes it up in the look the game has now. */
  show(): void {
    this.element.replaceChildren(this.quests.outcome(this.model.mission, this.told));
  }

  /** Adds who leads the band from now on, if somebody new does: not before all is known, as the leader's fate would be told with it. */
  nameSuccessor(): void {
    const { succession } = this.model;
    if (succession) this.told.append(el("p", { className: "quest-succession", attrs: { "data-testid": "succession" } }, succession));
  }
}
