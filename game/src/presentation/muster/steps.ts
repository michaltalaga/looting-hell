import { TURN_SPEED, turnedToward } from "../battle/turning";
import type { Standing } from "../camp/road/ground";
import { turnToward } from "../camp/road/ground";

/** How fast somebody steps forward or back, in metres a second: briskly, as the player waits to see it. */
const PACE = 2.1;
/** Nearer than this to where they are bound, in metres, somebody is there. */
const THERE = 0.01;
const DEGREE = Math.PI / 180;

/** Somebody who goes from one place to another on foot, turning the way they go and, once there, the way they are to face. */
export class Steps {
  private now: Standing;
  /** How far they have walked since they last stood, in metres; null while they stand. */
  private gone: number | null = null;

  constructor(at: Standing) {
    this.now = at;
  }

  get at(): Standing {
    return this.now;
  }

  get walked(): number | null {
    return this.gone;
  }

  /** Puts them there at once. */
  put(at: Standing): void {
    this.now = at;
    this.gone = null;
  }

  /** Takes them this many seconds further on their way. */
  toward(to: Standing, seconds: number): void {
    const { x, z, turn } = this.now;
    const left = Math.hypot(to.x - x, to.z - z);
    const isThere = left < THERE;
    const wanted = isThere ? to.turn : turnToward(this.now, to);
    const turned = turnedToward(turn * DEGREE, wanted * DEGREE, TURN_SPEED * seconds) / DEGREE;
    // Nobody walks backwards: they get as far as they already face the way they go.
    const far = isThere ? left : Math.min(left, PACE * seconds * Math.max(0, Math.cos((wanted - turned) * DEGREE)));
    this.gone = isThere ? null : (this.gone ?? 0) + far;
    this.now = left === 0 ? { x, z, turn: turned } : { x: x + ((to.x - x) * far) / left, z: z + ((to.z - z) * far) / left, turn: turned };
  }
}
