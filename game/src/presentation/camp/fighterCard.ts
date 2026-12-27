import type { FighterFactsModel, RosterRowModel } from "../../application/view/viewModel";
import { abilityList } from "../dom/abilityList";
import type { Child } from "../dom/elements";
import { badge, el } from "../dom/elements";
import { withGold } from "../dom/goldText";
import { statRow } from "../dom/statRow";
import { figureSvg } from "../games/figure";
import type { CampSetting } from "./campScene";
import { pictureSlot } from "./picture";

/** How tall a painted figure stands in for a fighter's picture on their card, in pixels. */
const STAND_IN_HEIGHT = 200;

/** What stands on a fighter's card besides what is told of them. */
export interface OnFighterCard {
  readonly admin?: readonly Child[];
  /** What can be done, the last of it what the card is for. */
  readonly actions: readonly HTMLButtonElement[];
}

/** Everything about one fighter, of the band or yet to be hired. */
export function fighterCard(row: RosterRowModel, { look, pictures }: CampSetting, { admin = [], actions }: OnFighterCard): HTMLElement {
  return el(
    "article",
    { className: `card camp-card fighter-card${row.dead ? " is-dead" : ""}${row.facts ? " with-facts" : ""}`, attrs: { "data-fighter-card": row.fighterId, "aria-label": row.name } },
    ...admin,
    pictureSlot("fighter-card-figure", (room) => pictures.fighter(look, row, row.recovering, room), () => figureSvg(row.figure, STAND_IN_HEIGHT)),
    el("div", { className: "card-top" }, el("h3", { className: "heading" }, row.name), el("span", { className: "muted" }, [row.level, row.detail].filter(Boolean).join(" · "))),
    row.badge && el("div", { className: "tags" }, badge(row.badge)),
    row.facts && factLines(row.facts),
    el("p", { className: "small", attrs: { "data-testid": "wage" } }, ...withGold(row.wage)),
    actions.length > 0 && el("div", { className: "card-foot" }, ...actions),
  );
}

function factLines({ stats, gear, abilities }: FighterFactsModel): HTMLElement {
  return el("div", { className: "fighter-facts" }, statRow(stats), gear.length > 0 && el("p", { className: "small muted" }, gear.join(", ")), abilities.length > 0 && abilityList(abilities));
}
