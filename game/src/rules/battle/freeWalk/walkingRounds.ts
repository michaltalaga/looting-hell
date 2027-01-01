import type { BattleFighter } from "../../../domain/battle/battleState";
import { findBattleFighter, isStanding } from "../../../domain/battle/battleState";
import type { Pace } from "../../../domain/battle/pace";
import type { Point } from "../../../domain/battle/point";
import { metresBetween } from "../../../domain/battle/point";
import type { FreeWalk } from "../../../domain/battle/ports/freeWalk";
import type { Hearers } from "../../../domain/battle/hearers";
import type { GuardDuty, Noise } from "../../../domain/battle/ports/guardDuty";
import type { Way } from "../../../domain/battle/tacticalEvents";
import type { Alarm, Patrol, TacticalState } from "../../../domain/battle/tacticalState";
import { whoGoesToLook } from "./whoGoesToLook";

/** How far the band gets, in metres, while a group stands at a stop of its round: long enough to come up to them from out of their sight. So a round is as hard to slip past at any pace. */
const STANDS_WHILE = 9;
/** Where nobody has asked for this long, in seconds, there was a fight: whoever took no part in it stands and listens for a while from its end on. */
const FIGHT_BETWEEN = 1;

/** A group is where it stays while all of them are this near to it, in metres. */
const AT_HOME = 3;

/** Guards who go round together from one stop to the next, and stand at each for a while; and who go to see what they have heard, and back to their round once they have been there. */
export class WalkingRounds implements GuardDuty {
  private readonly walk: FreeWalk;
  private readonly pace: () => Pace;
  /** Since when each group stands where it is, on the battle's clock. */
  private readonly standsSince = new Map<Patrol, number>();
  /** What those who heard it have set out for. */
  private answered = new WeakSet<Alarm>();
  /** When it was asked last who sets out, on the same clock. */
  private askedAt = 0;

  /** The pace is that of the band, asked for anew each moment as the player may change it. */
  constructor(walk: FreeWalk, pace: () => Pace) {
    this.walk = walk;
    this.pace = pace;
  }

  settingOut(state: TacticalState): readonly Way[] {
    const { clock } = state.battle;
    if (clock - this.askedAt > FIGHT_BETWEEN) this.beginAnew();
    this.askedAt = clock;
    return [...this.toLook(state), ...(state.patrols ?? []).flatMap((patrol) => this.onTheirRound(patrol, state))];
  }

  answering(state: TacticalState, hearers: readonly Hearers[], noise: Noise): readonly Hearers[] {
    return whoGoesToLook(state, hearers, noise);
  }

  givingUp(state: TacticalState): readonly Alarm[] {
    return (state.alarms ?? []).filter((alarm) => this.answered.has(alarm) && groupOf(alarm, state).every(({ route }) => route.length === 0));
  }

  private beginAnew(): void {
    this.standsSince.clear();
    this.answered = new WeakSet();
  }

  /** Those who have heard something set out for it at once, from wherever they are. */
  private toLook(state: TacticalState): readonly Way[] {
    return (state.alarms ?? []).filter((alarm) => !this.answered.has(alarm)).flatMap((alarm) => {
      this.answered.add(alarm);
      return this.walk.waysTo(state.battle, groupOf(alarm, state).map(({ id }) => id), alarm.from);
    });
  }

  private onTheirRound(patrol: Patrol, state: TacticalState): readonly Way[] {
    const group = groupOf(patrol, state);
    const isBusy = state.alarms?.some(({ who }) => who.some((id) => patrol.who.includes(id))) || group.some(({ route }) => route.length > 0);
    if (group.length === 0 || isBusy) {
      this.standsSince.delete(patrol);
      return [];
    }
    const { clock } = state.battle;
    const since = this.standsSince.get(patrol) ?? clock;
    this.standsSince.set(patrol, since);
    if (clock - since < STANDS_WHILE / this.pace().speed || staysHere(patrol, group)) return [];
    return this.walk.waysTo(state.battle, group.map(({ id }) => id), nextStop(patrol, group));
  }
}

/** Those of a group who still keep watch: who have noticed nobody. */
function groupOf({ who }: Pick<Patrol, "who">, { battle, unaware }: TacticalState): readonly BattleFighter[] {
  return who.flatMap((id) => findBattleFighter(battle, id) ?? []).filter((fighter) => isStanding(fighter) && unaware.includes(fighter.id));
}

/** Whether these have one place alone, and are there. */
function staysHere({ stops: [home, ...others] }: Patrol, group: readonly BattleFighter[]): boolean {
  return !home || (others.length === 0 && group.every(({ at }) => metresBetween(at, home) <= AT_HOME));
}

/** The stop after the one they are at, or are nearest to where something has held them up on their way. */
function nextStop({ stops }: Patrol, group: readonly BattleFighter[]): Point {
  const metres = (stop: Point) => group.reduce((sum, { at }) => sum + metresBetween(at, stop), 0);
  const nearest = stops.reduce((best, stop, index) => (metres(stop) < metres(stops[best] as Point) ? index : best), 0);
  return stops[(nearest + 1) % stops.length] as Point;
}
