import type { FighterPose } from "../fighterView";
import type { PoseAnimator } from "./crowdBody";

/** A looping clip inside the baked animation texture. */
export interface BakedClip {
  /** First texture row of the clip. */
  start: number;
  frames: number;
  fps: number;
}

/** Time to blend from one pose to the next, in seconds. */
const BLEND_SECONDS = 0.3;

/** Loop length in seconds. The last baked frame repeats the first, so it is skipped. */
function period(clip: BakedClip): number {
  return clip.frames > 1 ? (clip.frames - 1) / clip.fps : 1;
}

function rowAt(clip: BakedClip, time: number): number {
  if (clip.frames <= 1) return clip.start;
  return clip.start + (Math.floor(time * clip.fps) % (clip.frames - 1));
}

function smoothstep(x: number): number {
  return x * x * (3 - 2 * x);
}

/**
 * Plays one clip, or blends from clip A to clip B. The renderer reads the two
 * texture rows and B's weight; the graphics card mixes the bone matrices.
 */
export class ClipBlender implements PoseAnimator {
  private a: BakedClip;
  private timeA: number;
  private b: BakedClip | null = null;
  private timeB = 0;
  private blend = 0;

  constructor(
    private readonly clips: Readonly<Record<FighterPose, BakedClip>>,
    pose: FighterPose,
    phase: number,
  ) {
    this.a = clips[pose];
    this.timeA = phase * period(this.a);
  }

  setPose(pose: FighterPose): void {
    const clip = this.clips[pose];
    if (clip === (this.b ?? this.a)) return;
    if (this.b && clip === this.a) {
      // Changed its mind mid-blend: blend back from where it is.
      [this.a, this.b] = [this.b, this.a];
      [this.timeA, this.timeB] = [this.timeB, this.timeA];
      this.blend = 1 - this.blend;
      return;
    }
    if (this.b && this.blend >= 0.5) {
      this.a = this.b;
      this.timeA = this.timeB;
    }
    this.b = clip;
    this.timeB = 0;
    this.blend = 0;
  }

  advance(dt: number): void {
    this.timeA = (this.timeA + dt) % period(this.a);
    if (!this.b) return;
    this.timeB = (this.timeB + dt) % period(this.b);
    this.blend += dt / BLEND_SECONDS;
    if (this.blend >= 1) {
      this.a = this.b;
      this.timeA = this.timeB;
      this.b = null;
      this.blend = 0;
    }
  }

  get rowA(): number {
    return rowAt(this.a, this.timeA);
  }

  get rowB(): number {
    return this.b ? rowAt(this.b, this.timeB) : this.rowA;
  }

  get weightB(): number {
    return this.b ? smoothstep(this.blend) : 0;
  }
}
