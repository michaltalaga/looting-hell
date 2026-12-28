import type { CastMember } from "../../../src/presentation/camp/babylon/band/cast";
import type { CampBand } from "../../../src/presentation/camp/babylon/campBand";
import { LADDER_MOVES } from "../../../src/presentation/camp/onFoot/ladders";
import { BED_MOVES, isLow, isLying } from "../../../src/presentation/camp/onFoot/upAndDown";
import type { Spot } from "../../../src/presentation/space/vector3";

/** What a person's feet stand on: the ball of each. */
const FEET = ["ball_l", "ball_r"] as const;
/** Everybody's steps are judged over every so many metres they get further: longer than two steps, so that the moments one foot takes over from the other say little. */
const STRETCH = 1.5;
/** Whoever walks leaves the foot they stand on where it is. Looked at a few times in each step, it seems to go along for less than this share of the way: that of somebody who slides goes along for all of it. */
const HELD = 0.5;
/** Whoever gets further than this from one look to the next, in metres, didn't step there: the outer end of a stretcher that swings round a bend goes so far, and that is let pass. */
const SWINGS = 0.6;
/** Nobody at all gets further than this on their own: whoever does was put there. */
const PUT_THERE = 1;

/** Getting out of a bed or into it, up from the ground, or up a ladder: nobody takes a step meanwhile. */
const RISING: ReadonlySet<string> = new Set([...BED_MOVES, ...LADDER_MOVES]);
const isOnFoot = ({ pose, loft }: Pick<CastMember, "pose" | "loft">): boolean => (pose.raised === 0 || loft !== undefined) && !isLow(pose) && !isLying(pose) && ![pose, ...(pose.over ?? [])].some(({ clip }) => RISING.has(clip));

/** Where somebody was last seen, and how far they and the foot that held the ground best have got since their steps were last judged, in metres. */
interface Seen {
  readonly at: Spot;
  readonly feet: readonly Spot[];
  readonly far: number;
  readonly slid: number;
}

/** Keeps a list of who was carried over the ground without a step of their own, or put elsewhere at once, as they are drawn, so that a test can say all of it at once. */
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
      const at = { x, y: 0, z };
      const further = before && feet.length === FEET.length && before.feet.length === FEET.length ? along(before.at, at) : 0;
      const isGoingOn = before !== undefined && further < SWINGS;
      if (further > PUT_THERE) this.find(id, `${id} was put ${further.toFixed(1)} m further, ${when}`);
      const far = isGoingOn ? before.far + further : 0;
      const slid = isGoingOn && further > 0 ? before.slid + Math.min(further, ...feet.map((foot, index) => along(before.feet[index]!, foot))) : (before?.slid ?? 0);
      const isJudged = far >= STRETCH;
      if (isJudged) this.walked += far;
      if (isJudged && slid / far > HELD) this.find(id, `${id} slid ${slid.toFixed(1)} of ${far.toFixed(1)} m, ${when}`);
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

  /** Only the first of each is told, as one fault mostly leads to the next. */
  private find(id: string, what: string): void {
    if (!this.found.has(id)) this.found.set(id, what);
  }
}

/** How far one is from another over the ground. */
const along = (one: Spot, other: Spot): number => Math.hypot(one.x - other.x, one.z - other.z);
