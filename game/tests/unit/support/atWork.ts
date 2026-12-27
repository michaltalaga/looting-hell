import type { GroundPoint } from "../../../src/presentation/camp/road/ground";

/** What these hold comes down on what they work at, or goes into it, as they do so. */
export const TOOL_AT_WORK: ReadonlySet<string> = new Set(["attack", "hammer", "saw", "stir"]);
/** Whoever does these has their hands on or in the thing before them. */
const HANDS_AT_WORK: ReadonlySet<string> = new Set(["rummage", "saw", "hang-up", "stir", "hammer"]);
/** So many small cubes they may be in it for that, more than a brush: two hands. */
const HANDS = 16;
/** Their hands are still there as they turn to go, until they are this far away, in metres. */
const TURNED_AWAY = 0.4;

/** How far somebody who does this may be in the thing they work at. */
export const handsIn = (clip: string | undefined): number => (clip !== undefined && HANDS_AT_WORK.has(clip) ? HANDS : 0);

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
