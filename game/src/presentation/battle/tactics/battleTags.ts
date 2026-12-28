import type { Aim } from "../../../application/battle/tactics/ordersAhead";
import type { TacticalBattle } from "../../../application/battle/tactics/tacticalBattle";
import type { BattleFighter } from "../../../domain/battle/battleState";
import { isStanding } from "../../../domain/battle/battleState";
import type { Point } from "../../../domain/battle/point";
import { el } from "../../dom/elements";
import { withGold } from "../../dom/goldText";
import type { FighterTags, PlacedSign } from "../battleViewport";
import { woundMeter } from "../battleViewport";
import { sideLight } from "../footLight";
import type { StoreysInView } from "../storeysInView";
import { storeyArrow } from "./storeyPicker";

const PERCENT = 100;

/** Who has a tag over their head just now, and what it says. */
export interface BattleTags extends FighterTags {
  readonly fighters: readonly BattleFighter[];
}

/** The tags of whoever the player has picked, points at or could strike, and short ones of those on another floor of a house, to be found by. */
export function battleTags(battle: TacticalBattle, storeys: StoreysInView): BattleTags {
  const { highlights: { aims }, pointedFighter } = battle;
  const aimAt = (fighter: BattleFighter) => aims.find((aim) => aim.fighterId === fighter.id);
  const isMeant = (fighter: BattleFighter) => battle.selection.has(fighter.id) || fighter.id === pointedFighter?.id || aimAt(fighter) !== undefined;
  const floorsUp = ({ at }: BattleFighter) => storeys.floorsUp(at);
  return {
    fighters: battle.shown.fighters.filter((fighter) => isMeant(fighter) || (isStanding(fighter) && floorsUp(fighter) !== 0)),
    shown: (fighter) => `${fighter.name} ${isMeant(fighter) ? `${fighter.woundsLeft}/${fighter.wounds}` : ""} ${oddsLabel(aimAt(fighter))} ${floorsUp(fighter)}`,
    label: (fighter) => {
      const aim = aimAt(fighter);
      const arrow = arrowTo(fighter.at, storeys);
      if (!isMeant(fighter)) return [...arrow, fighter.name];
      return [...arrow, `${fighter.name} `, woundMeter(fighter.woundsLeft, fighter.wounds), ...(aim ? [el("span", { className: "tag-odds", attrs: { "data-testid": "hit-chance", title: oddsTitle(aim) } }, oddsLabel(aim))] : [])];
    },
    active: ({ id, sideId }) => (battle.active.has(id) ? sideLight(battle.sideIndex(sideId)) : null),
  };
}

/**
 * What is said over spots of the board, with an arrow where that is on another floor: over where the player's fighters are
 * to go next its name, which points there from afar; over anything else to be taken only what it is worth, and its name once
 * the player points at it, as a room may be full of such things.
 */
export function battleSigns({ signs, pointedFind }: TacticalBattle, storeys: StoreysInView): readonly PlacedSign[] {
  return signs.map(({ id, at, name, worth }) => {
    const words = worth === undefined ? name : `${pointedFind === id ? `${name} ` : ""}${worth}`;
    return { id, at, kind: worth === undefined ? "goal-sign" : "find-sign", pointsThere: worth === undefined, shown: `${words} ${storeys.floorsUp(at)}`, label: () => [...arrowTo(at, storeys), ...withGold(words)] };
  });
}

/** Which way another floor lies, as an arrow; nothing for what is on the floor in view. */
function arrowTo(at: Point, storeys: StoreysInView): readonly Node[] {
  const floors = storeys.floorsUp(at);
  return floors === 0 ? [] : [storeyArrow(floors > 0)];
}

/** The chance each attack of the strike on offer hits, as the tag over its target shows it. */
function oddsLabel(aim: Aim | undefined): string {
  return aim ? `${Math.round(aim.odds.hitChance * PERCENT)}%` : "";
}

/** The strike on offer in full, for a pointer resting on the tag. */
function oddsTitle(aim: Aim): string {
  const { odds, loudness } = aim;
  return `${odds.weapon.name}: ${odds.attacks} attacks, each hits ${oddsLabel(aim)}, ${odds.damage} wounds a hit, ${odds.criticalDamage} a critical, heard ${loudness} hexes away`;
}
