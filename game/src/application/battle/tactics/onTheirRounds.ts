import type { BattleFighter } from "../../../domain/battle/battleState";
import { findBattleFighter, isStanding } from "../../../domain/battle/battleState";
import type { Point } from "../../../domain/battle/point";
import { weaponsReaching } from "../../../domain/battle/strikes";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import { onTheirWays } from "./settingOut";
import type { TacticalContext } from "./tacticalCommands";

/** The battle with those guards on their way whose round goes on now. */
export function goingRound(state: TacticalState, { duty }: Pick<TacticalContext, "duty">): TacticalState {
  return onTheirWays(state, duty.settingOut(state));
}

/** What passes while the guards stand where they are: each goes on with their way after it. */
export function whileGuardsStand(state: TacticalState, pass: (state: TacticalState) => TacticalState): TacticalState {
  const guards = state.battle.fighters.filter(({ id }) => state.unaware.includes(id));
  const passed = pass(onTheirWays(state, guards.map(({ id }) => ({ fighterId: id, route: [] }))));
  return onTheirWays(passed, guards.map(({ id, route }) => ({ fighterId: id, route })));
}

/** The battle with whoever goes for somebody on another way where that one has walked on, so that no weapon would reach them any more from where the way led. */
export function following(state: TacticalState, context: Pick<TacticalContext, "walk" | "space" | "tactics">): TacticalState {
  return Object.entries(state.hunts).reduce((so, [hunterId, targetId]) => {
    const [hunter, target] = [findBattleFighter(so.battle, hunterId), findBattleFighter(so.battle, targetId)];
    if (!hunter || !target || !isStanding(hunter) || !isStanding(target)) return so;
    const reaches = (from: BattleFighter, at: Point) => weaponsReaching(so, { ...from, at }, target, context).length > 0;
    return reaches(hunter, hunter.route.at(-1) ?? hunter.at) ? so : onTheirWays(so, context.walk.waysWhere(so.battle, [hunterId], reaches));
  }, state);
}
