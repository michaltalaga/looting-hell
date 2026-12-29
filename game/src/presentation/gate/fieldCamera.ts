import type { Eye } from "../space/eye";
import { Vector3 } from "../space/vector3";

/** How high the picture opens, in radians. */
const OPENING = 0.67;
/** How the viewer sees one of them. `wide`: how much of the world the picture must show across, in metres. */
const CLOSE = { raised: 0.36, nearest: 4.6, wide: 2.7 } as const;
/** How the viewer sees a chest or something else on the ground, with whoever stands round it: from high enough to look into it. */
const GROUND = { raised: 0.42, nearest: 5.8, middle: 0.8 } as const;
/** Over one of them, as while a fate is awaited, the viewer creeps this much nearer, and as long as this, in seconds. */
const CREEP = { nearer: 0.2, takes: 7 } as const;
/** What is looked at of one fighter is this high over the ground, in metres. */
const MIDDLE = 0.75;
/** How quickly the viewer comes to what they turn to: this share of the way is left after a second. */
const LAG = 0.012;
/** So near to where they are bound, in metres and radians together, the viewer is there: they come to rest at the very spot, not wherever the last picture before it had them, or names over heads lie otherwise on a slow machine. */
const THERE = 0.002;
const NEAR = 0.3;
const FAR = 420;

/** How the viewer sees something: from how far away, in metres, from how high up, how far over it the middle of the picture is, and how far to the right of it, all in radians. */
export interface Framing {
  readonly away: number;
  readonly raised: number;
  readonly over: number;
  readonly aside?: number;
}

/** Where the viewer stands, and how far down and to the right they look, in radians. */
interface Sight {
  readonly eye: Vector3;
  readonly down: number;
  readonly aside: number;
}

const NOWHERE: Sight = { eye: Vector3.Zero(), down: 0, aside: 0 };

/** The viewer before the gate: before everybody, or over one of them. */
export class FieldCamera {
  private aspect = 1;
  private at: Sight | null = null;
  private wanted: () => Sight = () => NOWHERE;
  /** How long the viewer has looked at what they look at now, in seconds. */
  private looked = 0;

  /** What the field is seen through now. */
  get eye(): Eye {
    const { eye, down, aside } = this.at ?? NOWHERE;
    return { at: eye, turn: aside, down, opening: OPENING, aspect: this.aspect, near: NEAR, far: FAR };
  }

  /** How far the top edge of the picture is from its middle, for each metre away. */
  get halfUp(): number {
    return Math.tan(OPENING / 2);
  }

  /** Looks at a place, framed as is asked for at each moment, by how many seconds it has been looked at. */
  look(at: () => Vector3, framing: (looked: number) => Framing): void {
    this.looked = 0;
    this.wanted = () => {
      const { away, raised, over, aside = 0 } = framing(this.looked);
      return { eye: eyeFrom(at(), away, raised), down: raised - over, aside };
    };
  }

  /** Comes close to somebody. */
  lookAtOne(foot: () => Vector3): void {
    this.look(
      () => foot().add(new Vector3(0, MIDDLE, 0)),
      (looked) => ({ away: Math.max(CLOSE.nearest, CLOSE.wide / 2 / this.halfAcross) * (1 - CREEP.nearer * Math.min(1, looked / CREEP.takes)), raised: CLOSE.raised, over: 0 }),
    );
  }

  /** Looks at something on the ground people come to, so wide in all, in metres. */
  lookAtGround(foot: Vector3, wide: number): void {
    this.look(() => foot.add(new Vector3(0, GROUND.middle, 0)), () => ({ away: Math.max(GROUND.nearest, wide / 2 / this.halfAcross), raised: GROUND.raised, over: 0 }));
  }

  /** Comes nearer to where the viewer is bound, or there at once; says whether they moved, or see more or less than before. */
  update(seconds: number, aspect: number, atOnce: boolean): boolean {
    const resized = aspect !== this.aspect && Number.isFinite(aspect) && aspect > 0;
    if (resized) this.aspect = aspect;
    if (!atOnce) this.looked += seconds;
    const goal = this.wanted();
    const from = this.at;
    const left = from ? Vector3.Distance(from.eye, goal.eye) + Math.abs(from.down - goal.down) + Math.abs(from.aside - goal.aside) : Infinity;
    if (left === 0 && !resized) return false;
    this.at = !from || atOnce || resized || left < THERE ? goal : nearer(from, goal, 1 - LAG ** seconds);
    return true;
  }

  /** How far to one side the picture shows, for each metre away. */
  private get halfAcross(): number {
    return this.halfUp * this.aspect;
  }
}

function nearer(from: Sight, goal: Sight, share: number): Sight {
  const toward = (start: number, end: number) => start + (end - start) * share;
  return { eye: Vector3.Lerp(from.eye, goal.eye, share), down: toward(from.down, goal.down), aside: toward(from.aside, goal.aside) };
}

function eyeFrom(at: Vector3, away: number, raised: number): Vector3 {
  return at.add(new Vector3(0, away * Math.sin(raised), -away * Math.cos(raised)));
}
