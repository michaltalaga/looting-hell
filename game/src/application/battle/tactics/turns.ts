import type { BattleFighterId } from "../../../domain/battle/battleState";
import type { TurnOrder } from "../../../domain/battle/ports/turnOrder";
import type { TacticalFact } from "../../../domain/battle/tacticalEvents";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import { isFought } from "../../../domain/battle/tacticalState";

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
