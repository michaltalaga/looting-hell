import type { BattleState, SideId } from "../../../domain/battle/battleState";
import { isStanding } from "../../../domain/battle/battleState";
import type { TacticalFact } from "../../../domain/battle/tacticalEvents";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import { isInFight } from "../../../domain/battle/tacticalState";

/** A turn-based battle after a change, and what happened in it. */
export interface TacticalStep {
  readonly state: TacticalState;
  readonly events: readonly TacticalFact[];
}

/** The one side with fighters still standing, once every other has none; null while two or more stand. */
export function lastSideStanding(battle: BattleState): SideId | null {
  const standing = battle.sides.filter((side) => battle.fighters.some((fighter) => fighter.sideId === side.id && isStanding(fighter)));
  return standing.length === 1 ? (standing[0]?.id ?? null) : null;
}

/**
 * What it brings that the fighter has acted: the turn goes on to the other side if it has a fighter yet to act, else back; a new
 * round begins once all have acted, or after a free blow, another side the first to act in it. With nobody left on one side who knows of the other, the fight ends.
 */
export function afterActivation(state: TacticalState, fighterId: string): readonly TacticalFact[] {
  const { activation, battle, opener, round, sideToAct } = state;
  const sides = battle.sides.map((side) => side.id);
  const inFight = battle.fighters.filter((fighter) => isInFight(state, fighter));
  const ended = (next: SideId | null): TacticalFact => ({ type: "activationEnded", fighterId, next });
  if (new Set(inFight.map(({ sideId }) => sideId)).size < 2) return [ended(null), { type: "fightEnded" }];
  const ready = activation?.isFree ? [] : inFight.filter(({ id }) => id !== fighterId && !state.spent.includes(id));
  const next = [...sidesAfter(sides, sideToAct), sideToAct].find((sideId) => ready.some((fighter) => fighter.sideId === sideId)) ?? null;
  if (next !== null) return [ended(next)];
  const [other = opener] = sidesAfter(sides, activation?.isFree ? sideToAct : opener);
  return [ended(null), { type: "roundStarted", round: round + 1, sideId: other }];
}

/** The other sides in the order they take turns after this one. */
function sidesAfter(sides: readonly SideId[], sideId: SideId): readonly SideId[] {
  const at = sides.indexOf(sideId);
  return [...sides.slice(at + 1), ...sides.slice(0, at)];
}
