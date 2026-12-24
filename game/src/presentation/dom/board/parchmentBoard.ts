import type { BoardScreenModel, MissionCardModel, MissionOfferModel } from "../../../application/view/viewModel";
import type { Emit } from "../elements";
import { ARROW_ICON, COIN_ICON, actionButton, el, icon } from "../elements";
import type { MissionBoardView, MissionPictures } from "./missionBoardView";
import "./parchmentBoard.css";

const PRIZE_ICON_SIZE = 20;
const TAKE_ICON_SIZE = 16;

/** A wooden board where someone nails up the missions: each a parchment with a woodcut, its prize and its guards, taken by clicking it. */
export class ParchmentBoard implements MissionBoardView {
  private readonly pictures: MissionPictures;

  constructor(pictures: MissionPictures) {
    this.pictures = pictures;
  }

  board(model: BoardScreenModel, emit: Emit): HTMLElement {
    return el(
      "main",
      { className: "screen quest-board", attrs: { "data-testid": "board-screen", "aria-label": model.heading } },
      el("h1", { className: "fell quest-board-name" }, model.heading),
      el("div", { className: "quest-sheets" }, ...model.missions.map((mission) => this.offer(mission, emit))),
      actionButton(model.back, emit, "button button-quiet quest-board-back"),
    );
  }

  notice(mission: MissionCardModel): HTMLElement {
    return this.sheet(mission, "quest-notice", el("p", { className: "quest-tale" }, mission.description));
  }

  /** A mission on the board; its button covers the whole sheet, so a click anywhere takes it down. */
  private offer(mission: MissionOfferModel, emit: Emit): HTMLElement {
    const take = actionButton(mission.action, emit, "quest-take");
    take.append(icon(ARROW_ICON, TAKE_ICON_SIZE));
    return this.sheet(mission, "quest-offer", take);
  }

  private sheet(mission: MissionCardModel, className: string, foot: HTMLElement): HTMLElement {
    const picture = this.pictures.get(mission.missionId);
    return el(
      "article",
      { className: `quest-sheet ${className}`, attrs: { "data-mission": mission.missionId, "aria-label": mission.name } },
      el("h2", { className: "fell" }, mission.name),
      picture && el("img", { className: "quest-picture", attrs: { src: picture, alt: "" } }),
      el("p", { className: "quest-prize" }, icon(COIN_ICON, PRIZE_ICON_SIZE), el("span", {}, mission.reward.join(" · "))),
      el(
        "p",
        { className: "quest-guards" },
        `Guarded by ${mission.guards}`,
        mission.guardGroups && el("span", { className: "quest-guard-groups" }, mission.guardGroups.map((group) => `${group.count} × ${group.name}`).join(", ")),
        el("span", { className: "quest-intel" }, mission.intel.text),
      ),
      foot,
    );
  }
}
