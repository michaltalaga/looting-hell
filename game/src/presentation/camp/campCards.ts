import type { CampScreenModel, ImprovementCardModel, RosterRowModel, TearDownModel } from "../../application/view/viewModel";
import { adminTools, forAdmin } from "../dom/adminTools";
import type { Emit } from "../dom/elements";
import { actionButton, badge, el } from "../dom/elements";
import { withGold } from "../dom/goldText";
import { figureSvg } from "../games/figure";
import type { CampSetting, CampTarget } from "./campScene";
import { pictureSlot } from "./picture";
import type { Villager } from "./road/campLook";
import type { SmallTalk } from "./smallTalk";
import type { StatusFold } from "./statusFold";
import type { FighterTypeEditor } from "./typeEditor";

/** How tall a painted figure stands in for a fighter's picture on their card, in pixels. */
const STAND_IN_HEIGHT = 200;

/** What the cards are made with, and remember from one drawing to the next. */
export interface CardParts {
  readonly smallTalk: SmallTalk;
  /** What an admin finds on a fighter's card besides. */
  readonly statuses: StatusFold;
  readonly editor?: FighterTypeEditor | undefined;
}

/** The card of what the player picked in the camp, a fighter alive or dead and a villager among it, or null when it has none or is gone. */
export function campCard(target: CampTarget, model: CampScreenModel, emit: Emit, setting: CampSetting, { smallTalk, statuses, editor }: CardParts): HTMLElement | null {
  switch (target.kind) {
    case "building": {
      const card = model.improvements.find((improvement) => improvement.improvementId === target.id);
      return card ? buildingCard(card, emit) : null;
    }
    case "fighter": {
      const row = [...model.roster, ...model.dead].find((fighter) => fighter.fighterId === target.id);
      return row ? fighterCard(row, emit, setting, statuses, editor && (() => editor.open(model.warbandType, row))) : null;
    }
    case "villager": {
      const villager = setting.look.villager(target.id);
      return villager && villagerCard(villager, setting, smallTalk);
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
    { className: `card camp-card building-card status-${card.status}`, attrs: { "data-improvement": card.improvementId, "aria-label": card.name } },
    adminRow(...card.tools.map((tool) => actionButton(tool, emit, ""))),
    el("div", { className: "card-top" }, el("h3", { className: "fell" }, card.name), el("span", { className: "muted" }, card.kindName)),
    el(
      "div",
      { className: "pips", attrs: { "aria-label": card.levelLabel } },
      ...Array.from({ length: card.maxLevel }, (_, index) => el("span", { className: index < card.level ? "pip pip-on" : "pip" })),
      el("span", { className: "muted small" }, card.levelLabel),
    ),
    el("p", { className: "summary" }, ...withGold(card.summary)),
    card.next && el("p", { className: card.status === "locked" || card.status === "dormant" ? "next warn" : "next" }, ...withGold(card.next)),
    el("p", { className: "muted small" }, ...withGold(card.upkeepLabel)),
    (card.tearDown ?? card.action) && el("div", { className: "card-foot" }, card.action && actionButton(card.action, emit, "button button-small button-main"), card.tearDown && tearDownButton(card.tearDown, emit)),
  );
}

/** Pulls the building down at a click; pointed at, it says what else goes with it. */
function tearDownButton({ action, warning }: TearDownModel, emit: Emit): HTMLButtonElement {
  const button = actionButton(action, emit, "button button-small");
  if (warning) button.title = warning;
  return button;
}

/** What an admin may do to what a card is about; null with nothing to do. */
function adminRow(...buttons: readonly HTMLButtonElement[]): HTMLElement | null {
  return buttons.length === 0 ? null : adminTools("card-admin", ...buttons.map(forAdmin));
}

/** `edit` opens the fighter's type in the content editor, where there is one beside the game. */
function fighterCard(row: RosterRowModel, emit: Emit, { look, pictures }: CampSetting, statuses: StatusFold, edit?: () => void): HTMLElement {
  const heal = row.action && actionButton(row.action, emit, "button button-small button-main");
  const editType = edit && el("button", { attrs: { type: "button", "aria-label": `Edit ${row.figure.role}` }, onClick: edit }, "Edit");
  const status = statuses.render(row, emit);
  return el(
    "article",
    { className: `card camp-card fighter-card${row.dead ? " is-dead" : ""}`, attrs: { "data-fighter-card": row.fighterId, "aria-label": row.name } },
    adminRow(...(status ? [status.toggle] : []), ...(editType ? [editType] : [])),
    status?.panel,
    pictureSlot("fighter-card-figure", (room) => pictures.fighter(look, row, row.recovering, room), () => figureSvg(row.figure, STAND_IN_HEIGHT)),
    el("div", { className: "card-top" }, el("h3", { className: "fell" }, row.name), el("span", { className: "muted" }, `${row.level} · ${row.detail}`)),
    row.badge && el("div", { className: "tags" }, badge(row.badge)),
    el("p", { className: "small", attrs: { "data-testid": "wage" } }, ...withGold(row.wage)),
    heal && el("div", { className: "card-foot" }, heal),
  );
}

function villagerCard(villager: Villager, { look, pictures }: CampSetting, smallTalk: SmallTalk): HTMLElement {
  const { id, name, trade, work } = villager;
  return el(
    "article",
    { className: "card camp-card fighter-card", attrs: { "data-villager-card": id, "aria-label": name } },
    pictureSlot("fighter-card-figure", (room) => pictures.fighter(look, { villagerId: id }, false, room), () => el("span", {})),
    el("div", { className: "card-top" }, el("h3", { className: "fell" }, name), el("span", { className: "muted" }, `${trade} · ${work}`)),
    ...smallTalk.render(villager),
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
      ...model.hires.map((hire) => el("div", { className: "hire" }, actionButton(hire.action, emit, "button button-small"), el("span", { className: "muted small" }, ...withGold(hire.wage)))),
    ),
  );
}
