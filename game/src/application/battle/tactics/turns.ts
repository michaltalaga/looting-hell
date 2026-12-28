import type { BattleFighterId } from "../../../domain/battle/battleState";
import { findBattleFighter } from "../../../domain/battle/battleState";
import { withHandsFree } from "../../../domain/battle/plunder";
import type { TacticalKnowledge } from "../../../domain/battle/ports/tacticalRules";
import type { TurnOrder } from "../../../domain/battle/ports/turnOrder";
import type { TacticalFact } from "../../../domain/battle/tacticalEvents";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import { isFought } from "../../../domain/battle/tacticalState";
import { enemiesWithinReach } from "../../../domain/battle/walks";

/** A turn-based battle after a change, and what happened in it. */
export interface TacticalStep {
  readonly state: TacticalState;
  readonly events: readonly TacticalFact[];
}

/** What it brings that the fighter has acted: another turn, a new round, or, with nobody left on one side who knows of the other, the end of the fight. */
export function afterActivation(state: TacticalState, fighterId: BattleFighterId, turns: TurnOrder): readonly TacticalFact[] {
  if (!isFought(state)) return [{ type: "activationEnded", fighterId, next: null }, { type: "fightEnded" }];
  const { sideId, opensRound } = turns.after(state, fighterId);
  if (!opensRound) return [{ type: "activationEnded", fighterId, next: sideId }];
  return [{ type: "activationEnded", fighterId, next: null }, { type: "roundStarted", round: state.round + 1, sideId }];
}

/**
 * Whether the fighter acting has done something and can do nothing more: a free blow is all there is of a turn, and else they may
 * walk no further and strike nobody within reach from where they stand, nor would there be anybody if they put down what is in both their hands.
 */
export function isUsedUp(state: TacticalState, context: Pick<TacticalKnowledge, "space" | "tactics" | "allowance">): boolean {
  const { activation, battle } = state;
  const { allowance, tactics, space } = context;
  const fighter = activation && findBattleFighter(battle, activation.fighterId);
  if (!fighter || !allowance.hasBegun(activation)) return false;
  if (activation.isFree) return true;
  if (!allowance.forbids("walk", activation) && allowance.stepsLeft(activation, tactics.steps(fighter, battle)) >= space.leastWalk) return false;
  return allowance.forbids("strike", activation) !== null || enemiesWithinReach({ ...state, battle: withHandsFree(battle) }, fighter, context).length === 0;
}
