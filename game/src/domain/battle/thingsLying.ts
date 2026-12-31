import type { BattleFighter, BattleState } from "./battleState";
import type { Find } from "./plunder";
import { carriedBy, inBothHands, lyingFinds } from "./plunder";
import type { Point } from "./point";
import type { GridSpace } from "./ports/gridSpace";
import type { TacticalRules } from "./ports/tacticalRules";
import type { Prize, PrizePlace } from "./prize";
import { hasPrize, lyingPrize } from "./prize";

type Things = Pick<BattleState, "prize" | "plunder">;
type Cells = Pick<GridSpace, "treadsOn" | "sameCell">;
type Room = Pick<TacticalRules, "hasRoomFor">;

/** Something that lies in a place of its own: what a side has come for, or anything else worth taking. */
export type LyingThing = { readonly prize: Prize } | { readonly find: Find };

/** Everything that lies there now: the prop each is drawn as, the cell it is taken up from, and what it rests on, where that is no ground. */
export function thingsLying(battle: Things): readonly (PrizePlace & Pick<Prize, "propId">)[] {
  const prize = lyingPrize(battle);
  return [...(prize ? [{ propId: prize.propId, at: prize.at, ...(prize.on ? { on: prize.on } : {}) }] : []), ...lyingFinds(battle).map(({ propId, at }) => ({ propId, at }))];
}

/** Where anything lies that is walked round, but by whoever comes for it. */
export function placesOfThings(battle: Things): readonly Point[] {
  return thingsLying(battle).map(({ at }) => at);
}

/** The props that things of a battle are drawn as, one for each thing, whoever has it now. */
export function propsOfThings({ prize, plunder }: Things): readonly string[] {
  return [...(prize ? [prize] : []), ...(plunder?.finds ?? [])].map(({ propId }) => propId);
}

/** What lies on this cell; null where nothing does. */
export function thingOn(battle: Things, cell: Point, space: Cells): LyingThing | null {
  const prize = lyingPrize(battle);
  if (prize && space.treadsOn(cell, prize.at)) return { prize };
  const find = lyingFinds(battle).find(({ at }) => space.treadsOn(cell, at));
  return find ? { find } : null;
}

/** Whether a fighter who comes to this thing takes it up: it is for their side to take, and they have room for it. Else they go round it, so nobody ever stands in it. */
export function takesUp(battle: Things, fighter: Pick<BattleFighter, "id" | "sideId">, thing: LyingThing, rules: Room): boolean {
  if ("prize" in thing) return thing.prize.sideId === fighter.sideId;
  return battle.plunder?.sideId === fighter.sideId && rules.hasRoomFor(carriedBy(battle, fighter), thing.find);
}

/** Whether something heavy gets away over this cell, as it lies where those who take it came in. */
export function isWayOut({ prize, plunder }: Things, cell: Point, space: Cells): boolean {
  return [...(prize?.wayOut ?? []), ...(plunder?.wayOut ?? [])].some((over) => space.sameCell(over, cell));
}

/** How many heavy things a fighter goes along with, each of which slows them down. */
export function burdensOf(battle: Things, fighter: Pick<BattleFighter, "id">): number {
  return (hasPrize(battle, fighter) ? 1 : 0) + (inBothHands(battle, fighter) ? 1 : 0);
}
