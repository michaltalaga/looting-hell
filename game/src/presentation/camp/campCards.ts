import type { CampScreenModel, ImprovementCardModel, RosterRowModel } from "../../application/view/viewModel";
import type { Emit } from "../dom/elements";
import { actionButton, badge, el } from "../dom/elements";
import { figureSvg } from "../games/figure";
import type { CampSetting, CampTarget } from "./campScene";
import { pictureSlot } from "./picture";

/** How tall a painted figure stands in for a fighter's picture on their card, in pixels. */
const STAND_IN_HEIGHT = 200;

/** The card of what the player picked in the camp, or null when it has none or is gone (such as a fighter no longer in the band). */
export function campCard(target: CampTarget, model: CampScreenModel, emit: Emit, setting: CampSetting): HTMLElement | null {
  switch (target.kind) {
    case "building": {
      const card = model.improvements.find((improvement) => improvement.improvementId === target.id);
      return card ? buildingCard(card, emit) : null;
    }
    case "fighter": {
      const row = model.roster.find((fighter) => fighter.fighterId === target.id);
      return row ? fighterCard(row, emit, setting) : null;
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
  );
}

function fighterCard(row: RosterRowModel, emit: Emit, { look, pictures }: CampSetting): HTMLElement {
  return el(
    "article",
    { className: "card camp-card fighter-card", attrs: { "data-fighter-card": row.fighterId, "aria-label": row.name } },
    pictureSlot("fighter-card-figure", (wanted) => pictures.fighter(look, row.recruitId, row.recovering, wanted), () => figureSvg(row.figure, STAND_IN_HEIGHT)),
    el("div", { className: "card-top" }, el("h3", { className: "fell" }, row.name), el("span", { className: "muted" }, `${row.level} · ${row.detail}`)),
    row.badge && el("div", { className: "tags" }, badge(row.badge)),
    el("p", { className: "small", attrs: { "data-testid": "wage" } }, row.wage),
    row.action && el("div", { className: "card-foot" }, actionButton(row.action, emit, "button button-small")),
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
