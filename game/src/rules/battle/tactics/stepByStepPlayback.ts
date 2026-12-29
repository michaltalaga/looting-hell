import type { BattleFighter } from "../../../domain/battle/battleState";
import { facingOnTheWay, isStanding } from "../../../domain/battle/battleState";
import type { StrikeTiming } from "../../../domain/battle/blow";
import { doneStriking } from "../../../domain/battle/blow";
import type { Playback } from "../../../domain/battle/ports/playback";
import type { Pace } from "../../../domain/battle/pace";
import type { Point } from "../../../domain/battle/point";
import { metresBetween, partWay } from "../../../domain/battle/point";
import type { Weapon } from "../../../domain/battle/weapon";
import type { Missile } from "../../../domain/model/missile";

/** Seconds from the start of a strike until its blow lands: about when most fighters' own swings reach furthest. */
const BLOW_LANDS_AFTER = 0.6;
/** How long a strike takes from its start to its end, in seconds. */
const STRIKE_SECONDS = 1.1;

/** Seconds from the start of a strike until the weapon is aimed and lets go, and how fast what it shoots flies, in metres a second: arrows and bolts slower than real ones, so that they are seen on their way. */
const SHOTS: Readonly<Record<Missile, { readonly leavesAfter: number; readonly speed: number }>> = {
  ball: { leavesAfter: 1, speed: 200 },
  arrow: { leavesAfter: 1.4, speed: 17 },
  bolt: { leavesAfter: 0.8, speed: 24 },
};
/** How long a shooter goes on aiming, or is thrown back by its gun, once the shot has left, in seconds. */
const LOWERS_AFTER = 0.7;
/** The shortest a strike goes on once the shot has landed, in seconds, so that what it does is seen. */
const SEEN_TO_LAND = 0.4;

/** Fighters go their ways from cell to cell at a steady pace, asked for anew each moment as the player may change it, and each strike takes a moment. */
export const stepByStep = (pace: () => Pace): Playback => ({
  strike: strikeOf,
  gait: () => pace().gait,
  busy: (state) => state.fighters.some((fighter) => isStanding(fighter) && (fighter.route.length > 0 || fighter.blow !== null)),
  untilNextSpot: (state) => Math.min(Infinity, ...state.fighters.filter(isStanding).flatMap(({ at, route: [next] }) => (next ? [metresBetween(at, next) / pace().speed] : []))),
  advance: (state, seconds) => {
    const clock = state.clock + seconds;
    return { ...state, clock, fighters: state.fighters.map((fighter) => playedOut(fighter, seconds, clock, pace())) };
  },
});

function strikeOf({ shoots }: Weapon, distance: number): StrikeTiming {
  if (!shoots) return { landsAfter: BLOW_LANDS_AFTER, endsAfter: STRIKE_SECONDS };
  const { leavesAfter, speed } = SHOTS[shoots];
  const landsAfter = leavesAfter + distance / speed;
  return { landsAfter, endsAfter: Math.max(leavesAfter + LOWERS_AFTER, landsAfter + SEEN_TO_LAND), shot: { missile: shoots, leavesAfter } };
}

function playedOut(fighter: BattleFighter, seconds: number, clock: number, pace: Pace): BattleFighter {
  if (!isStanding(fighter)) return fighter;
  if (fighter.route.length > 0) return movedOn(fighter, seconds, pace);
  if (fighter.blow) return doneStriking(fighter, clock);
  return fighter.activity === "idle" ? fighter : { ...fighter, activity: "idle" };
}

function movedOn(fighter: BattleFighter, seconds: number, { speed, gait }: Pace): BattleFighter {
  let left = speed * seconds;
  let at = fighter.at;
  let facing = fighter.facing;
  const route = [...fighter.route];
  while (left > 0 && route.length > 0) {
    const next = route[0] as Point;
    const distance = metresBetween(at, next);
    facing = facingOnTheWay({ at, facing }, next);
    if (distance <= left) {
      at = next;
      left -= distance;
      route.shift();
    } else {
      at = partWay(at, next, left / distance);
      left = 0;
    }
  }
  return { ...fighter, at, facing, route, activity: route.length > 0 ? gait : "idle" };
}
