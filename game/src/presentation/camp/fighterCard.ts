import type { RosterRowModel } from "../../application/view/viewModel";
import { abilityList } from "../ui/parts/abilityList";
import type { Child, PieceOf } from "../ui/piece";
import { badge, box, card, doll, paragraph, scrap } from "../ui/pieces";
import type { CampSetting } from "./campScene";
import "./fighterCard.css";
import { personStage } from "./personStage";
import { weaponSlots } from "./weaponSlots";

/** How tall a painted figure stands in for a fighter's picture on their card, in pixels. */
const STAND_IN_HEIGHT = 200;

/** What stands on a fighter's card besides what is told of them. */
export interface OnFighterCard {
  readonly admin?: readonly Child[];
  /** What can be done, the last of it what the card is for. */
  readonly actions: readonly PieceOf<"button">[];
}

/** Everything about one fighter, of the band or yet to be hired: their own numbers beside their figure, then what they fight with and what they can do. */
export function fighterCard(row: RosterRowModel, setting: CampSetting, { admin = [], actions }: OnFighterCard): PieceOf<"part"> {
  const { fighterId, facts, dead } = row;
  return card(
    { name: `card camp-card on-board fighter-card${dead ? " is-dead" : ""}${facts ? " with-facts" : ""}`, key: `fighter ${fighterId}`, label: row.name, marks: { "fighter-card": fighterId } },
    ...admin,
    personStage({ name: row.name, detail: [row.detail, " ", dead && stampOf(row)], progress: row.progress, numbers: facts?.stats ?? [], likeness: row, wounded: row.recovering, standIn: doll(row.figure, STAND_IN_HEIGHT) }, setting),
    facts && facts.weapons.length > 0 && weaponSlots(facts.weapons, setting),
    toldOf(row, actions),
  );
}

/** How they died, what they can do, what ails them and what they cost, on a sheet of its own, with what can be done about them; none where there is nothing to tell. */
function toldOf(row: RosterRowModel, actions: readonly PieceOf<"button">[]): PieceOf<"part"> | null {
  const standing = [!row.dead && stampOf(row), row.wage && paragraph({ name: "small", marks: { testid: "wage" } }, row.wage)].filter(Boolean);
  const told = [
    row.epitaph && paragraph({ name: "fighter-epitaph", marks: { testid: "epitaph" } }, row.epitaph),
    row.facts && row.facts.abilities.length > 0 && abilityList(row.facts.abilities),
    row.wounds.length > 0 && paragraph({ name: "fighter-wounds small" }, row.wounds.join(", ")),
    standing.length + actions.length > 0 && box({ name: "fighter-foot" }, box({ name: "fighter-standing" }, ...standing), actions.length > 0 && box({ name: "fighter-actions" }, ...actions)),
  ].filter(Boolean);
  return told.length > 0 ? scrap({}, ...told) : null;
}

/** What is stamped on a fighter, such as how many missions they miss. */
const stampOf = ({ badge: stamped }: RosterRowModel): Child => stamped && badge(stamped);
