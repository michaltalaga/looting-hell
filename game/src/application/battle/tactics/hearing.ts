import { applyTacticalEvents } from "../../../domain/battle/applyTacticalEvent";
import type { BattleFighter } from "../../../domain/battle/battleState";
import { findBattleFighter, replaceBattleFighter } from "../../../domain/battle/battleState";
import { hearersOf, unawareOf } from "../../../domain/battle/hearers";
import type { TacticalFact } from "../../../domain/battle/tacticalEvents";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import { walkTowards } from "../../../domain/battle/approach";
import type { TacticalContext } from "./tacticalCommands";
import type { TacticalStep } from "./turns";

/** A blow that has just landed, or a bell just rung, is heard by those who keep watch near enough, group by group, unless they are on their way there already. */
export function hearing(state: TacticalState, just: readonly TacticalFact[], { space, tactics }: Pick<TacticalContext, "space" | "tactics">): TacticalStep | null {
  if (state.phase === "over") return null;
  const events = just.flatMap((event, at): readonly TacticalFact[] => {
    // One shot that hits several is one noise.
    if (event.type === "struck" && just.findIndex((other) => other.type === "struck" && other.attackerId === event.attackerId) !== at) return [];
    const by = event.type === "struck" ? event.attackerId : event.type === "called" ? event.fighterId : null;
    const striker = by === null ? undefined : findBattleFighter(state.battle, by);
    if ((event.type !== "struck" && event.type !== "called") || !striker) return [];
    const weapon = state.arms[striker.id]?.find(({ id }) => id === event.weaponId) ?? tactics.unarmed;
    const from = space.cellAt(striker.at) ?? striker.at;
    return hearersOf(state, weapon, from, { space, tactics }).map(({ nearest, who }): TacticalFact => ({ type: "heard", by: nearest.id, whom: striker.id, who: who.map(({ id }) => id), from }));
  });
  return events.length > 0 ? { state: applyTacticalEvents(state, events), events } : null;
}

/** As a round of a fight begins, those who have heard it come nearer, each as far as they get in a turn: they aren't in it until they notice somebody. */
export function comingToLook(state: TacticalState, just: readonly TacticalFact[], context: Pick<TacticalContext, "space" | "tactics" | "stops" | "playback">): TacticalStep | null {
  if (state.phase !== "fighting" || !just.some(({ type }) => type === "roundStarted")) return null;
  const events: TacticalFact[] = [];
  let arrived = state;
  const walking: BattleFighter[] = [];
  for (const { who, from } of state.alarms ?? []) {
    for (const fighter of unawareOf(state, who)) {
      const walk = walkTowards(arrived.battle, fighter, from, context.tactics.means(fighter, state.battle).steps, context);
      if (!walk) continue;
      const event: TacticalFact = { type: "walked", fighterId: fighter.id, steps: walk.steps, route: walk.route };
      events.push(event);
      arrived = applyTacticalEvents(arrived, [event]);
      walking.push({ ...fighter, route: walk.route, activity: context.playback.gait() });
    }
  }
  return events.length > 0 ? { state: { ...arrived, battle: walking.reduce(replaceBattleFighter, arrived.battle) }, events } : null;
}

/** Those who have been where they heard something, as they walk about freely, and found nobody there. */
export function findingNobody(state: TacticalState, { duty }: Pick<TacticalContext, "duty">): TacticalStep | null {
  const events = duty.givingUp(state).map(({ who }): TacticalFact => ({ type: "foundNobody", who }));
  return events.length > 0 ? { state: applyTacticalEvents(state, events), events } : null;
}
