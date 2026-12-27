import type { BattleFighter } from "../../../domain/battle/battleState";
import { findBattleFighter, isStanding } from "../../../domain/battle/battleState";
import type { Pace } from "../../../domain/battle/pace";
import type { Point } from "../../../domain/battle/point";
import type { FreeWalk } from "../../../domain/battle/ports/freeWalk";
import type { GuardDuty } from "../../../domain/battle/ports/guardDuty";
import type { Way } from "../../../domain/battle/tacticalEvents";
import type { Patrol, TacticalState } from "../../../domain/battle/tacticalState";

/** How far the band gets, in metres, while a group stands at a stop of its round: long enough to come up to them from out of their sight. So a round is as hard to slip past at any pace. */
const STANDS_WHILE = 9;
/** Where nobody has asked for this long, in seconds, there was a fight: whoever took no part in it stands and listens for a while from its end on. */
const FIGHT_BETWEEN = 1;

/** Guards who go round together from one stop to the next, and stand at each for a while. */
export class WalkingRounds implements GuardDuty {
  private readonly walk: FreeWalk;
  private readonly pace: () => Pace;
  /** Since when each group stands where it is, on the battle's clock. */
  private readonly standsSince = new Map<Patrol, number>();
  /** When it was asked last who sets out, on the same clock. */
  private askedAt = 0;

  /** The pace is that of the band, asked for anew each moment as the player may change it. */
  constructor(walk: FreeWalk, pace: () => Pace) {
    this.walk = walk;
    this.pace = pace;
  }

  settingOut(state: TacticalState): readonly Way[] {
    const { clock } = state.battle;
    if (clock - this.askedAt > FIGHT_BETWEEN) this.standsSince.clear();
    this.askedAt = clock;
    return (state.patrols ?? []).flatMap((patrol) => {
      const group = groupOf(patrol, state);
      if (group.length === 0 || group.some(({ route }) => route.length > 0)) {
        this.standsSince.delete(patrol);
        return [];
      }
      const since = this.standsSince.get(patrol) ?? clock;
      this.standsSince.set(patrol, since);
      return clock - since < STANDS_WHILE / this.pace().speed ? [] : this.walk.waysTo(state.battle, group.map(({ id }) => id), nextStop(patrol, group));
    });
  }
}

/** Those who still walk a round: who have noticed nobody. */
function groupOf({ who }: Patrol, { battle, unaware }: TacticalState): readonly BattleFighter[] {
  return who.flatMap((id) => findBattleFighter(battle, id) ?? []).filter((fighter) => isStanding(fighter) && unaware.includes(fighter.id));
}

/** The stop after the one they are at, or are nearest to where something has held them up on their way. */
function nextStop({ stops }: Patrol, group: readonly BattleFighter[]): Point {
  const metres = (stop: Point) => group.reduce((sum, { at }) => sum + Math.hypot(at.x - stop.x, at.z - stop.z), 0);
  const nearest = stops.reduce((best, stop, index) => (metres(stop) < metres(stops[best] as Point) ? index : best), 0);
  return stops[(nearest + 1) % stops.length] as Point;
}
