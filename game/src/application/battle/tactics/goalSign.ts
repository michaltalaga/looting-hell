import type { BattleFighterId, BattleState, SideId } from "../../../domain/battle/battleState";
import { isStanding, lastSideStanding } from "../../../domain/battle/battleState";
import { inBothHands, knownFinds, lyingFinds } from "../../../domain/battle/plunder";
import type { Point } from "../../../domain/battle/point";
import { metresBetween } from "../../../domain/battle/point";
import type { Prize } from "../../../domain/battle/prize";
import { lyingPrize } from "../../../domain/battle/prize";
import { quarryOf } from "../../../domain/battle/quarry";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import { fightersOf } from "../../../domain/battle/tacticalState";
import { capitalised } from "../../view/words";
import type { BoardIntent } from "./tacticalIntent";

/** A word over a spot of the board where something is for the player's side: what or whom they have come for, the way out with it, or anything else worth taking. */
export interface BoardSign {
  readonly id: string;
  readonly at: Point;
  readonly name: string;
  /** What a click on it is a click on. */
  readonly on: BoardIntent;
  /** What it comes to in the funds, for a thing to be sold, such as "120 gold". */
  readonly worth?: string;
}

/** The prize that a side is still to get away with, which wins it the battle: none once that is over, or with nobody left to keep it from them, as all of the field is theirs then. */
export function prizeToGetAwayWith(state: TacticalState, sideId: SideId): Prize | null {
  const { prize } = state.battle;
  return prize?.sideId === sideId && hasToGetAway(state, sideId) ? prize : null;
}

/** What is said over where a side is to go next, the first thing first: over whom it has come to kill, as long as it sees them, or where its prize lies; and over the middle of the way out, once somebody has the prize or their hands full. None where there is nothing for them to do about any of it. */
export function goalSigns(state: TacticalState, sideId: SideId, seen: ReadonlySet<BattleFighterId>): readonly BoardSign[] {
  return state.phase === "over" ? [] : [quarrySign(state.battle, sideId, seen), prizeSign(state.battle, sideId), wayOutSign(state, sideId)].filter((sign) => sign !== null);
}

function quarrySign(battle: BattleState, sideId: SideId, seen: ReadonlySet<BattleFighterId>): BoardSign | null {
  const hunted = quarryOf(battle, sideId);
  return hunted && seen.has(hunted.fighter.id) ? { id: hunted.fighter.id, at: hunted.fighter.at, name: capitalised(hunted.quarry.name), on: { type: "pointAtFighter", fighterId: hunted.fighter.id } } : null;
}

function prizeSign(battle: BattleState, sideId: SideId): BoardSign | null {
  const lying = lyingPrize(battle);
  return lying?.sideId === sideId ? { id: lying.propId, at: lying.at, name: capitalised(lying.name), on: { type: "pointAtCell", at: lying.at } } : null;
}

function wayOutSign(state: TacticalState, sideId: SideId): BoardSign | null {
  const at = middleOf(wayOutFor(state, sideId));
  return at ? { id: "way-out", at, name: "Way out", on: { type: "pointAtCell", at } } : null;
}

/** What is said over everything else that lies there for a side to take, as far as they know of it. */
export function findSigns({ phase, battle }: TacticalState, sideId: SideId, currency = "gold"): readonly BoardSign[] {
  if (phase === "over" || battle.plunder?.sideId !== sideId) return [];
  return knownFinds(lyingFinds(battle)).map(({ id, at, name, worth }) => ({ id, at, name: capitalised(name), worth: `${worth} ${currency}`, on: { type: "pointAtFind", findId: id } }));
}

/** The cells over which a side gets away with what they came for, or with what somebody carries in both hands; none while nobody has any such thing, or nobody is left who would keep them from it. */
export function wayOutFor(state: TacticalState, sideId: SideId): readonly Point[] {
  const { battle } = state;
  if (!hasToGetAway(state, sideId)) return [];
  const prize = prizeToGetAwayWith(state, sideId);
  if (prize && prize.carrierId !== null) return prize.wayOut;
  return fightersOf(state, sideId).some((fighter) => isStanding(fighter) && inBothHands(battle, fighter)) ? (battle.plunder?.wayOut ?? []) : [];
}

/** Whether a side can't simply walk off with what it has: somebody is left who would keep them from it. */
function hasToGetAway({ phase, battle }: TacticalState, sideId: SideId): boolean {
  return phase !== "over" && lastSideStanding(battle) !== sideId;
}

/** Whichever of these cells is nearest to the middle of them all. */
function middleOf(cells: readonly Point[]): Point | null {
  const mean = (along: "x" | "z") => cells.reduce((sum, cell) => sum + cell[along], 0) / cells.length;
  const middle = { x: mean("x"), z: mean("z") };
  return cells.toSorted((one, other) => metresBetween(one, middle) - metresBetween(other, middle))[0] ?? null;
}
