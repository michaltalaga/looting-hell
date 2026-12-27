import { Vector3 } from "@babylonjs/core";
import type { CastMember } from "../../../src/presentation/camp/babylon/band/cast";
import type { CampBand } from "../../../src/presentation/camp/babylon/campBand";
import { LADDER_MOVES } from "../../../src/presentation/camp/onFoot/ladders";
import { BED_MOVES, isLow, isLying } from "../../../src/presentation/camp/onFoot/upAndDown";

/** What a person's feet stand on: the ball of each. */
const FEET = ["ball_l", "ball_r"] as const;
/** Everybody's steps are judged over every so many metres they get further: longer than two steps, so that the moments one foot takes over from the other say little. */
const STRETCH = 1.5;
/** Whoever walks leaves the foot they stand on where it is. Looked at a few times in each step, it seems to go along for less than this share of the way: that of somebody who slides goes along for all of it. */
const HELD = 0.5;
/** Somebody who is put elsewhere from one look to the next, instead of going there, gets further than this, in metres. */
const PUT_THERE = 0.6;

/** Getting out of a bed or into it, up from the ground, or up a ladder: nobody takes a step meanwhile. */
const RISING: ReadonlySet<string> = new Set([...BED_MOVES, ...LADDER_MOVES]);
const isOnFoot = ({ pose, loft }: Pick<CastMember, "pose" | "loft">): boolean => (pose.raised === 0 || loft !== undefined) && !isLow(pose) && !isLying(pose) && ![pose, ...(pose.over ?? [])].some(({ clip }) => RISING.has(clip));

/** Where somebody was last seen, and how far they and the foot that held the ground best have got since their steps were last judged, in metres. */
interface Seen {
  readonly at: Vector3;
  readonly feet: readonly Vector3[];
  readonly far: number;
  readonly slid: number;
}

/** Keeps a list of who was carried over the ground without a step of their own, as they are drawn, so that a test can say all of it at once. */
export class Slides {
  private readonly seen = new Map<string, Seen>();
  private readonly found = new Map<string, string>();
  private walked = 0;

  /** Looks at how all of these who are on their feet stand on the ground at a moment. */
  look(when: string, band: Pick<CampBand, "jointOf">, people: readonly Pick<CastMember, "id" | "x" | "z" | "pose" | "loft">[]): void {
    const onFoot = people.filter(isOnFoot);
    for (const id of this.seen.keys()) if (!onFoot.some((one) => one.id === id)) this.seen.delete(id);
    for (const { id, x, z } of onFoot) {
      const feet = FEET.flatMap((foot) => band.jointOf(id, foot) ?? []);
      const before = this.seen.get(id);
      const at = new Vector3(x, 0, z);
      const further = before && feet.length === FEET.length && before.feet.length === FEET.length ? along(before.at, at) : 0;
      const isGoingOn = before !== undefined && further < PUT_THERE;
      const far = isGoingOn ? before.far + further : 0;
      const slid = isGoingOn && further > 0 ? before.slid + Math.min(further, ...feet.map((foot, index) => along(before.feet[index]!, foot))) : (before?.slid ?? 0);
      const isJudged = far >= STRETCH;
      if (isJudged) this.walked += far;
      if (isJudged && slid / far > HELD && !this.found.has(id)) this.found.set(id, `${id} slid ${slid.toFixed(1)} of ${far.toFixed(1)} m, ${when}`);
      this.seen.set(id, { at, feet, far: isJudged ? 0 : far, slid: isJudged || !isGoingOn ? 0 : slid });
    }
  }

  /** How far all of them have gone on foot, in metres: with nobody on the move, this has seen nothing. */
  get metres(): number {
    return this.walked;
  }

  get all(): readonly string[] {
    return [...this.found.values()];
  }
}

/** How far one is from another over the ground. */
const along = (one: Vector3, other: Vector3): number => Math.hypot(one.x - other.x, one.z - other.z);
