import type { BattleFighter } from "../../../domain/battle/battleState";
import { isStanding } from "../../../domain/battle/battleState";
import type { Playback } from "../../../domain/battle/ports/playback";
import type { Point } from "../../../domain/battle/point";

/** How fast a fighter walks its way on screen, in metres a second. */
const SHOWN_SPEED = 2.4;
/** How long a strike is shown, in seconds. */
const STRIKE_SECONDS = 1.1;

/** Fighters walk their ways from cell to cell at a steady pace, and each strike is shown for a moment. */
export const STEP_BY_STEP: Playback = {
  strikeSeconds: STRIKE_SECONDS,
  busy: (state) => state.fighters.some((fighter) => isStanding(fighter) && (fighter.route.length > 0 || fighter.recovery > 0)),
  advance: (state, seconds) => ({ ...state, clock: state.clock + seconds, fighters: state.fighters.map((fighter) => playedOut(fighter, seconds)) }),
};

function playedOut(fighter: BattleFighter, seconds: number): BattleFighter {
  if (!isStanding(fighter)) return fighter;
  if (fighter.route.length > 0) return walked(fighter, seconds);
  if (fighter.recovery > 0) {
    const recovery = Math.max(0, fighter.recovery - seconds);
    return { ...fighter, recovery, activity: recovery > 0 ? "striking" : "idle" };
  }
  return fighter.activity === "idle" ? fighter : { ...fighter, activity: "idle" };
}

function walked(fighter: BattleFighter, seconds: number): BattleFighter {
  let left = SHOWN_SPEED * seconds;
  let at = fighter.at;
  let facing = fighter.facing;
  const route = [...fighter.route];
  while (left > 0 && route.length > 0) {
    const next = route[0] as Point;
    const distance = Math.hypot(next.x - at.x, next.z - at.z);
    if (distance > 0) facing = { x: next.x - at.x, z: next.z - at.z };
    if (distance <= left) {
      at = next;
      left -= distance;
      route.shift();
    } else {
      at = { x: at.x + (next.x - at.x) * (left / distance), z: at.z + (next.z - at.z) * (left / distance) };
      left = 0;
    }
  }
  return { ...fighter, at, facing, route, activity: route.length > 0 ? "moving" : "idle" };
}
