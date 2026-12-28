import type { RosterRowModel } from "../../application/view/viewModel";
import { abilityList } from "../dom/abilityList";
import type { Child } from "../dom/elements";
import { badge, el } from "../dom/elements";
import { withGold } from "../dom/goldText";
import { scrap } from "../dom/scrap";
import { figureSvg } from "../games/figure";
import type { CampSetting } from "./campScene";
import { personStage } from "./personStage";
import { weaponSlots } from "./weaponSlots";

import "./fighterCard.css";

/** How tall a painted figure stands in for a fighter's picture on their card, in pixels. */
const STAND_IN_HEIGHT = 200;

/** What stands on a fighter's card besides what is told of them. */
export interface OnFighterCard {
  readonly admin?: readonly Child[];
  /** What can be done, the last of it what the card is for. */
  readonly actions: readonly HTMLButtonElement[];
}

/** Everything about one fighter, of the band or yet to be hired: their own numbers beside their figure, then what they fight with and what they can do. */
export function fighterCard(row: RosterRowModel, setting: CampSetting, { admin = [], actions }: OnFighterCard): HTMLElement {
  const { facts } = row;
  return el(
    "article",
    { className: `card camp-card on-board fighter-card${row.dead ? " is-dead" : ""}${facts ? " with-facts" : ""}`, attrs: { "data-fighter-card": row.fighterId, "aria-label": row.name } },
    ...admin,
    personStage({ name: row.name, detail: [row.detail, " ", row.dead && stampOf(row)], numbers: [...row.progress, ...(facts?.stats ?? [])], likeness: row, wounded: row.recovering, standIn: () => figureSvg(row.figure, STAND_IN_HEIGHT) }, setting),
    facts && facts.weapons.length > 0 && weaponSlots(facts.weapons, setting),
    toldOf(row, actions),
  );
}

/** What they can do, what ails them and what they cost, on a sheet of its own, with what can be done about them; none where there is nothing to tell. */
function toldOf(row: RosterRowModel, actions: readonly HTMLButtonElement[]): HTMLElement | null {
  const standing = [!row.dead && stampOf(row), row.wage && el("p", { className: "small", attrs: { "data-testid": "wage" } }, ...withGold(row.wage))].filter(Boolean);
  const told = [
    row.facts && row.facts.abilities.length > 0 && abilityList(row.facts.abilities),
    row.wounds.length > 0 && el("p", { className: "small fighter-wounds" }, row.wounds.join(", ")),
    standing.length + actions.length > 0 && el("div", { className: "fighter-foot" }, el("div", { className: "fighter-standing" }, ...standing), actions.length > 0 && el("div", { className: "fighter-actions" }, ...actions)),
  ].filter(Boolean);
  return told.length > 0 ? scrap("div", {}, ...told) : null;
}

/** What is stamped on a fighter, such as how many missions they miss. */
const stampOf = ({ badge: stamped }: RosterRowModel): Child => stamped && badge(stamped);
