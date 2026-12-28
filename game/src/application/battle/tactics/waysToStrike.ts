import type { BattleFighter, BattleFighterId } from "../../../domain/battle/battleState";
import { findBattleFighter } from "../../../domain/battle/battleState";
import type { Point } from "../../../domain/battle/point";
import type { TacticalRules } from "../../../domain/battle/ports/tacticalRules";
import { armsOf, weaponsReaching } from "../../../domain/battle/strikes";
import type { Way } from "../../../domain/battle/tacticalEvents";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import type { TacticalContext } from "./tacticalCommands";

/** The way each of these goes to where one of their weapons reaches somebody, while they walk about freely. */
export function waysToStrike(state: TacticalState, fighterIds: readonly BattleFighterId[], target: BattleFighter, context: Pick<TacticalContext, "walk" | "space" | "tactics">): readonly Way[] {
  const reaches = (fighter: BattleFighter, at: Point) => weaponsReaching(state, { ...fighter, at }, target, context).length > 0;
  const steps = Math.max(0, ...fighterIds.map((id) => farthestReach(state, id, context.tactics)));
  return context.walk.waysWhere(state.battle, fighterIds, reaches, { at: target.at, steps });
}

function farthestReach(state: TacticalState, id: BattleFighterId, tactics: TacticalRules): number {
  const fighter = findBattleFighter(state.battle, id);
  return fighter ? Math.max(...armsOf(state, fighter, { tactics }).map((weapon) => tactics.range(weapon))) : 0;
}
