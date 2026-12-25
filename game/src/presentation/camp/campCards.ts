import type { CampScreenModel, ImprovementCardModel, RosterRowModel } from "../../application/view/viewModel";
import type { Emit } from "../dom/elements";
import { WRENCH_ICON, actionButton, badge, el, icon } from "../dom/elements";
import "../dom/fold.css";
import { figureSvg } from "../games/figure";
import type { CampSetting, CampTarget } from "./campScene";
import { pictureSlot } from "./picture";
import type { StatusFold } from "./statusFold";
import type { FighterTypeEditor } from "./typeEditor";

/** How tall a painted figure stands in for a fighter's picture on their card, in pixels. */
const STAND_IN_HEIGHT = 200;

/** What whoever makes the game finds on a fighter's card besides. */
export interface FighterCardTools {
  readonly statuses: StatusFold;
  readonly editor?: FighterTypeEditor | undefined;
}

/** The card of what the player picked in the camp, a fighter alive or dead among it, or null when it has none or is gone. */
export function campCard(target: CampTarget, model: CampScreenModel, emit: Emit, setting: CampSetting, { statuses, editor }: FighterCardTools): HTMLElement | null {
  switch (target.kind) {
    case "building": {
      const card = model.improvements.find((improvement) => improvement.improvementId === target.id);
      return card ? buildingCard(card, emit) : null;
    }
    case "fighter": {
      const row = [...model.roster, ...model.dead].find((fighter) => fighter.fighterId === target.id);
      return row ? fighterCard(row, emit, setting, statuses, editor && (() => editor.open(model.warbandType, row))) : null;
    }
    case "hire":
      return hireCard(model, emit);
    case "missions":
      return null;
  }
}

function buildingCard(card: ImprovementCardModel, emit: Emit): HTMLElement {
  return el(
    "article",
    { className: `card camp-card status-${card.status}`, attrs: { "data-improvement": card.improvementId, "aria-label": card.name } },
    el("div", { className: "card-top" }, el("h3", { className: "fell" }, card.name), el("span", { className: "muted small" }, `${card.kindName} · ${card.origin}`)),
    el(
      "div",
      { className: "pips", attrs: { "aria-label": card.levelLabel } },
      ...Array.from({ length: card.maxLevel }, (_, index) => el("span", { className: index < card.level ? "pip pip-on" : "pip" })),
      el("span", { className: "muted small" }, card.levelLabel),
    ),
    el("div", { className: "tags" }, ...card.tags.map(badge)),
    el("p", { className: "summary" }, card.summary),
    card.next && el("p", { className: card.status === "locked" || card.status === "dormant" ? "next warn" : "next" }, card.next),
    el(
      "div",
      { className: "card-foot" },
      el("span", { className: "muted small" }, card.upkeepLabel),
      card.action ? actionButton(card.action, emit, "button button-small") : el("span", { className: "muted small" }, "Highest level"),
    ),
    waysToBeRid(card, emit),
  );
}

/** How a building goes: pulled down, folded away with what comes of it, as it can't be taken back; and whatever else whoever makes the game may do to it. */
function waysToBeRid({ tearDown, tools }: ImprovementCardModel, emit: Emit): HTMLElement | null {
  if (!tearDown && tools.length === 0) return null;
  return el(
    "div",
    { className: "building-ends" },
    tearDown && el(
      "details",
      { className: "fold", attrs: { "data-testid": "tear-down" } },
      el("summary", { attrs: { "data-focus": "tear down" } }, tearDown.label),
      el("p", { className: "small" }, tearDown.outcome),
      actionButton(tearDown.action, emit, "button button-small"),
    ),
    tools.length > 0 && el("div", { className: "building-tools", attrs: { "data-testid": "building-tools" } }, icon(WRENCH_ICON, 16), ...tools.map((tool) => actionButton(tool, emit, "debug-choice"))),
  );
}

/** `edit` opens the fighter's type in the content editor, where there is one beside the game. */
function fighterCard(row: RosterRowModel, emit: Emit, { look, pictures }: CampSetting, statuses: StatusFold, edit?: () => void): HTMLElement {
  const heal = row.action && actionButton(row.action, emit, "button button-small");
  const editType = edit && el("button", { className: "button button-small button-quiet", attrs: { type: "button" }, onClick: edit }, `Edit ${row.figure.role}`);
  return el(
    "article",
    { className: `card camp-card fighter-card${row.dead ? " is-dead" : ""}`, attrs: { "data-fighter-card": row.fighterId, "aria-label": row.name } },
    statuses.render(row, emit),
    pictureSlot("fighter-card-figure", (room) => pictures.fighter(look, row, row.recovering, room), () => figureSvg(row.figure, STAND_IN_HEIGHT)),
    el("div", { className: "card-top" }, el("h3", { className: "fell" }, row.name), el("span", { className: "muted" }, `${row.level} · ${row.detail}`)),
    row.badge && el("div", { className: "tags" }, badge(row.badge)),
    el("p", { className: "small", attrs: { "data-testid": "wage" } }, row.wage),
    (heal ?? editType) && el("div", { className: "card-foot" }, heal, editType),
  );
}

function hireCard(model: CampScreenModel, emit: Emit): HTMLElement {
  return el(
    "article",
    { className: "card camp-card hire-card", attrs: { "aria-label": "Hire" } },
    el("div", { className: "card-top" }, el("h3", { className: "fell" }, "Hire"), el("span", { className: "muted small" }, model.bandLabel)),
    el(
      "div",
      { className: "hires" },
      ...model.hires.map((hire) => el("div", { className: "hire" }, actionButton(hire.action, emit, "button button-small"), el("span", { className: "muted small" }, hire.wage))),
    ),
  );
}
