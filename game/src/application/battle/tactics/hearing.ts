import { applyTacticalEvents } from "../../../domain/battle/applyTacticalEvent";
import type { BattleFighter } from "../../../domain/battle/battleState";
import { findBattleFighter, replaceBattleFighter } from "../../../domain/battle/battleState";
import { hearersOf, lookingElsewhere, unawareOf } from "../../../domain/battle/hearers";
import type { TacticalFact } from "../../../domain/battle/tacticalEvents";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import { walkTowards } from "../../../domain/battle/approach";
import type { TacticalContext } from "./tacticalCommands";
import type { TacticalStep } from "./turns";

type HearingContext = Pick<TacticalContext, "space" | "tactics" | "duty">;

/**
 * A blow that has just landed, on a shut gate too, or a bell just rung, is heard by those who keep watch near enough, group by group, unless
 * they are on their way there already. Who of them goes to see is for their duty to say; the others look that way.
 */
export function hearing(state: TacticalState, just: readonly TacticalFact[], context: HearingContext): TacticalStep | null {
  if (state.phase === "over") return null;
  const heard = just.reduce<TacticalStep>((so, event, at) => {
    // One shot that hits several is one noise.
    if (event.type === "struck" && just.findIndex((other) => other.type === "struck" && other.attackerId === event.attackerId) !== at) return so;
    const events = heardOf(so.state, event, context);
    return { state: applyTacticalEvents(so.state, events), events: [...so.events, ...events] };
  }, { state, events: [] });
  return heard.events.length > 0 ? heard : null;
}

/** Who goes to see what this was, and who only looks up. */
function heardOf(state: TacticalState, event: TacticalFact, { space, tactics, duty }: HearingContext): readonly TacticalFact[] {
  if (event.type !== "struck" && event.type !== "called" && event.type !== "battered") return [];
  const striker = findBattleFighter(state.battle, event.type === "struck" ? event.attackerId : event.fighterId);
  if (!striker) return [];
  const weapon = state.arms[striker.id]?.find(({ id }) => id === event.weaponId) ?? tactics.unarmed;
  const from = space.cellAt(striker.at) ?? striker.at;
  const hearers = hearersOf(state, weapon, from, { space, tactics });
  const going = duty.answering(state, hearers, event.type === "called" ? "call" : "blow");
  const lookUp = lookingElsewhere(hearers.filter((group) => !going.includes(group)).flatMap(({ who }) => who), from);
  return [
    ...going.map(({ nearest, who }): TacticalFact => ({ type: "heard", by: nearest.id, whom: striker.id, who: who.map(({ id }) => id), from })),
    ...(lookUp.length > 0 ? [{ type: "lookedUp", who: lookUp.map(({ id }) => id), from } as const] : []),
  ];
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
