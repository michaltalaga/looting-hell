import type { FighterFactsModel, RosterRowModel } from "../../application/view/viewModel";
import { abilityList } from "../dom/abilityList";
import type { Child } from "../dom/elements";
import { badge, el } from "../dom/elements";
import { withGold } from "../dom/goldText";
import { statRow } from "../dom/statRow";
import { figureSvg } from "../games/figure";
import type { CampSetting } from "./campScene";
import { pictureSlot } from "./picture";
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

/** Everything about one fighter, of the band or yet to be hired: what they fight with first, beside their figure. */
export function fighterCard(row: RosterRowModel, setting: CampSetting, { admin = [], actions }: OnFighterCard): HTMLElement {
  const { look, pictures } = setting;
  const { facts } = row;
  return el(
    "article",
    { className: `card camp-card fighter-card${row.dead ? " is-dead" : ""}${facts ? " with-facts" : ""}`, attrs: { "data-fighter-card": row.fighterId, "aria-label": row.name } },
    ...admin,
    el(
      "div",
      { className: "fighter-card-doll" },
      pictureSlot("fighter-card-figure", (room) => pictures.fighter(look, row, row.recovering, room), () => figureSvg(row.figure, STAND_IN_HEIGHT)),
      el(
        "div",
        { className: "fighter-card-who" },
        el("div", { className: "card-top" }, el("h3", { className: "heading" }, row.name), rank(row)),
        ...(facts ? broughtAlong(facts, setting) : []),
      ),
    ),
    facts && facts.abilities.length > 0 && abilityList(facts.abilities),
    el("p", { className: "small", attrs: { "data-testid": "wage" } }, ...withGold(row.wage)),
    actions.length > 0 && el("div", { className: "card-foot" }, ...actions),
  );
}

/** How far somebody has come and what ails them. What is stamped on follows the last word, after a space, which is none where it starts a line. */
function rank({ level, detail, badge: stamped }: RosterRowModel): HTMLElement {
  return el("p", { className: "fighter-card-rank muted" }, [level, detail].filter(Boolean).join(" · "), " ", stamped && badge(stamped));
}

/** What somebody fights with, the weapons before anything else. */
function broughtAlong({ weapons, gear, stats }: FighterFactsModel, setting: CampSetting): readonly Child[] {
  return [weapons.length > 0 && weaponSlots(weapons, setting), gear.length > 0 && el("p", { className: "fighter-card-gear" }, gear.join(", ")), statRow(stats)];
}
