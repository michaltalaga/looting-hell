import { isLifted, WAYS_IN } from "../../../src/presentation/camp/onFoot/home/settingIn";
import type { GroundPoint } from "../../../src/presentation/camp/road/ground";

/** Whoever does these sits at a desk that is one with its seat. */
const AT_A_DESK: ReadonlySet<string> = new Set(["at-desk", "stamp", "desk-doze", "desk-papers"]);
/** What these hold comes down on what they work at, or goes into it, as they do so. */
export const TOOL_AT_WORK: ReadonlySet<string> = new Set(["attack", "hammer", "saw", "stir", ...AT_A_DESK]);
/** Whoever does these has their hands on or in the thing before them. */
const HANDS_AT_WORK: ReadonlySet<string> = new Set(["rummage", "look-over", "knock", "saw", "hang-up", "stir", "hammer", ...AT_A_DESK, ...WAYS_IN.filter((way) => !isLifted(way)).map(({ clip }) => clip)]);
/** So many small cubes they may be in it for that, more than a brush: two hands, and whoever sits there their seat and their knees under the board. */
const HANDS = 16;
const SEATED = 9;
/** Their hands are still there as they turn to go, until they are this far away, in metres. */
const TURNED_AWAY = 0.4;

/** Whether whoever does this works at a thing that stands before them. */
export const isAtWork = (clip: string | undefined): boolean => clip !== undefined && HANDS_AT_WORK.has(clip);

/** How far somebody who does this may be in the thing they work at. */
export const handsIn = (clip: string | undefined): number => (isAtWork(clip) ? HANDS : 0) + (clip !== undefined && AT_A_DESK.has(clip) ? SEATED : 0);

/** Remembers where people work, as those who set off from there have yet to take away their hands and what they hold. */
export class Workplaces {
  private readonly places = new Map<string, GroundPoint & { readonly clip: string }>();

  /** Has a look at what somebody is doing. */
  see({ id, x, z }: GroundPoint & { readonly id: string }, clip: string): void {
    if (HANDS_AT_WORK.has(clip) || TOOL_AT_WORK.has(clip)) this.places.set(id, { x, z, clip });
  }

  /** What somebody is at, or has just left off. */
  workOf({ id, x, z }: GroundPoint & { readonly id: string }): string | undefined {
    const at = this.places.get(id);
    return at && Math.hypot(at.x - x, at.z - z) < TURNED_AWAY ? at.clip : undefined;
  }
}
