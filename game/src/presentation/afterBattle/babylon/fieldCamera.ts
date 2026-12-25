import { TargetCamera, Vector3 } from "@babylonjs/core";
import type { Scene } from "@babylonjs/core";

/** How high the picture opens, in radians. */
const OPENING = 0.67;
/** How the viewer sees everybody: from how high up, in radians, how far the middle of the picture is over the first row, in radians, in a wide picture and in a tall one, which has more under it, and from how near at the nearest, in metres. */
const WHOLE = { raised: 0.31, over: { wide: 0.17, tall: 0.1 }, nearest: 7.6 } as const;
/** How the viewer sees one of them. `wide`: how much of the world the picture must show across, in metres. */
const CLOSE = { raised: 0.36, nearest: 4.6, wide: 2.7 } as const;
/** What is looked at of one fighter is this high over the ground, in metres. */
const MIDDLE = 0.75;
/** How quickly the viewer comes to what they turn to: this share of the way is left after a second. */
const LAG = 0.012;
const NEAR = 0.3;
const FAR = 420;

/** Where the viewer stands, and how far down they look, in radians. */
interface Sight {
  readonly eye: Vector3;
  readonly down: number;
}

/** The viewer after a battle: before everybody, or over one of them. */
export class FieldCamera {
  readonly camera: TargetCamera;
  private aspect = 1;
  private at: Sight | null = null;
  private wanted: () => Sight;

  constructor(scene: Scene) {
    this.camera = new TargetCamera("field camera", Vector3.Zero(), scene);
    this.camera.minZ = NEAR;
    this.camera.maxZ = FAR;
    this.camera.fov = OPENING;
    this.wanted = () => ({ eye: Vector3.Zero(), down: 0 });
  }

  /** Looks at everybody: the first row's middle, and how far they reach to each side of it, in metres. */
  lookAtAll(firstRow: Vector3, halfWide: () => number): void {
    this.wanted = () => {
      const away = Math.max(WHOLE.nearest, halfWide() / this.halfAcross);
      return { eye: eyeFrom(firstRow, away, WHOLE.raised), down: WHOLE.raised - (this.aspect < 1 ? WHOLE.over.tall : WHOLE.over.wide) };
    };
  }

  /** Comes close to somebody. */
  lookAtOne(foot: () => Vector3): void {
    this.wanted = () => {
      const away = Math.max(CLOSE.nearest, CLOSE.wide / 2 / this.halfAcross);
      return { eye: eyeFrom(foot().add(new Vector3(0, MIDDLE, 0)), away, CLOSE.raised), down: CLOSE.raised };
    };
  }

  /** Comes nearer to where the viewer is bound, or there at once; says whether they moved, or see more or less than before. */
  update(seconds: number, aspect: number, atOnce: boolean): boolean {
    const resized = aspect !== this.aspect && Number.isFinite(aspect) && aspect > 0;
    if (resized) this.aspect = aspect;
    const goal = this.wanted();
    const from = this.at;
    if (from && !resized && Vector3.Distance(from.eye, goal.eye) < 0.002) return false;
    const share = from && !atOnce && !resized ? 1 - LAG ** seconds : 1;
    this.at = from ? { eye: Vector3.Lerp(from.eye, goal.eye, share), down: from.down + (goal.down - from.down) * share } : goal;
    this.camera.position.copyFrom(this.at.eye);
    this.camera.rotation.set(this.at.down, 0, 0);
    return true;
  }

  /** How far to one side the picture shows, for each metre away. */
  private get halfAcross(): number {
    return Math.tan(OPENING / 2) * this.aspect;
  }
}

function eyeFrom(at: Vector3, away: number, raised: number): Vector3 {
  return at.add(new Vector3(0, away * Math.sin(raised), -away * Math.cos(raised)));
}
