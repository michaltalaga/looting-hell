import { applyTacticalEvents } from "../../../domain/battle/applyTacticalEvent";
import type { BattleFighter } from "../../../domain/battle/battleState";
import { findBattleFighter, isStanding, replaceBattleFighter } from "../../../domain/battle/battleState";
import { goesByPermit } from "../../../domain/battle/permit";
import type { GridSpace } from "../../../domain/battle/ports/gridSpace";
import type { Point } from "../../../domain/battle/point";
import type { TacticalFact } from "../../../domain/battle/tacticalEvents";
import type { Alarm, TacticalState } from "../../../domain/battle/tacticalState";
import { walkTowards } from "../../../domain/battle/walks";
import type { TacticalContext } from "./tacticalCommands";
import type { TacticalStep } from "./turns";

/** Whoever goes to see what they heard goes on there though the next blow is heard from this many cells beside it. */
const SAME_PLACE = 4;

/** A blow that has just landed is heard by those who keep watch near enough, group by group, unless they are on their way there already. */
export function hearing(state: TacticalState, just: readonly TacticalFact[], { space, tactics }: Pick<TacticalContext, "space" | "tactics">): TacticalStep | null {
  if (state.phase === "over") return null;
  const events = just.flatMap((event): readonly TacticalFact[] => {
    const striker = event.type === "struck" ? findBattleFighter(state.battle, event.attackerId) : undefined;
    if (event.type !== "struck" || !striker) return [];
    const weapon = state.arms[striker.id]?.find(({ id }) => id === event.weaponId) ?? tactics.unarmed;
    const from = space.cellAt(striker.at) ?? striker.at;
    return state.watches.flatMap((watch): readonly TacticalFact[] => {
      const who = unawareOf(state, watch);
      const [nearest] = who.toSorted((one, other) => space.distance(one.at, from) - space.distance(other.at, from));
      if (!nearest || space.distance(nearest.at, from) > tactics.loudness(weapon) || isGoingThere(state, nearest, from, space)) return [];
      return [{ type: "heard", by: nearest.id, whom: striker.id, who: who.map(({ id }) => id), from }];
    });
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

/** Those of a group who still know of nobody, but for whoever goes by a permit alone: they stay where they are. */
function unawareOf(state: TacticalState, who: readonly string[]): readonly BattleFighter[] {
  return who.flatMap((id) => findBattleFighter(state.battle, id) ?? []).filter((fighter) => isStanding(fighter) && state.unaware.includes(fighter.id) && !goesByPermit(state, fighter.id));
}

function isGoingThere({ alarms = [] }: TacticalState, { id }: BattleFighter, from: Point, space: GridSpace): boolean {
  return alarms.some((alarm: Alarm) => alarm.who.includes(id) && space.distance(alarm.from, from) <= SAME_PLACE);
}
