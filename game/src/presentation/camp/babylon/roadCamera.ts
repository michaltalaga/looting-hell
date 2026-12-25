import { Matrix, TargetCamera, Vector3 } from "@babylonjs/core";
import type { Scene } from "@babylonjs/core";
import type { Lookout as Spot } from "../road/missionBoard";
import type { GroundPoint } from "../road/ground";
import type { RoadPlan } from "../road/roadPlan";
import type { RoadSpot, Whereabouts } from "../road/whereabouts";

/** A place on the way up the road: how far along it the viewer is, how high over the ground, how far down they look (radians), and how far to the sides they may step. */
interface Lookout {
  readonly z: number;
  readonly above: number;
  readonly down: number;
  readonly aside: number;
}

/** From the first look at the whole camp, closer to the band, then over the bridge and up to the gate. */
const WAY: readonly Lookout[] = [
  { z: -26, above: 9, down: 0.085, aside: 9 },
  { z: -15, above: 5.8, down: 0.2, aside: 11 },
  { z: -6, above: 5.4, down: 0.2, aside: 9 },
  { z: 10, above: 6.2, down: 0.12, aside: 4 },
  { z: 30, above: 6.4, down: 0.08, aside: 3 },
  { z: 42, above: 9.6, down: -0.19, aside: 2 },
];
/** Where the viewer stands at first: at the foot of the way. */
const COMING_IN: RoadSpot = { along: WAY[0]?.z ?? 0, aside: 0 };
/** How far before something the viewer stops who goes to look at it, in metres. */
const LOOKED_AT_FROM = 13;
/** The ground under the viewer is felt this far ahead and behind, in metres, so that small rises don't shake them. */
const FELT = 5;
/** How high the picture opens, in radians, on a screen wide enough; on a narrow one it opens until this much shows to each side of the band, in metres, but no more than this. */
const OPENING = { usual: 0.67, half: 9.5, most: 1.25 } as const;
/** How quickly the viewer comes to where they are bound: this share of the way is left after a second. */
const LAG = 0.002;
/** How long the way takes from the road up to a spot off it, or back, in seconds. */
const LED = 1.1;
const NOWHERE: Spot = { x: 0, y: 0, z: 0, turn: 0 };
const NEAR = 0.5;
const FAR = 420;

/** The viewer's eye, which walks up and down the road and steps aside from it, and never goes through anything. */
export class RoadCamera {
  readonly camera: TargetCamera;
  private readonly plan: RoadPlan;
  private readonly whereabouts: Whereabouts;
  /** Where the viewer is. */
  private at: RoadSpot;
  private aspect = 0;
  /** A spot off the road the viewer was led to, whether they are still wanted there, and how much of the way to it they are, from 0 to 1. */
  private spot: Spot | null = null;
  private led = false;
  private onWay = 0;

  constructor(scene: Scene, plan: RoadPlan, whereabouts: Whereabouts) {
    this.plan = plan;
    this.whereabouts = whereabouts;
    this.at = this.bound;
    this.camera = new TargetCamera("camp camera", Vector3.Zero(), scene);
    this.camera.minZ = NEAR;
    this.camera.maxZ = FAR;
    this.stand();
  }

  /** Walks this many metres up the road, and steps this many to the right. */
  move(along: number, aside: number): void {
    this.go(this.bound.along + along, this.bound.aside + aside);
  }

  /** Walks to where something on the ground is seen from near. */
  see({ x, z }: GroundPoint): void {
    this.go(z - LOOKED_AT_FROM, x);
  }

  /** Walks to a spot, or as near to it as the road lets the viewer. */
  private go(along: number, aside: number): void {
    const [first, last] = [WAY[0] as Lookout, WAY.at(-1) as Lookout];
    const z = Math.max(first.z, Math.min(last.z, along));
    const most = lookoutAt(z).aside;
    this.whereabouts.spot = { along: z, aside: Math.max(-most, Math.min(most, aside)) };
  }

  /** Leads the viewer off the road to a spot, where they stay until let back; at once, or as a walk. */
  lead(spot: Spot, atOnce: boolean): void {
    this.led = true;
    if (atOnce) this.onWay = 1;
    this.spot = spot;
    this.stand();
  }

  /** Lets the viewer walk back to where they were on the road. */
  letBack(): void {
    this.led = false;
  }

  /** How much of the way to the spot they were led to is behind the viewer, from 0, on the road, to 1. */
  get way(): number {
    return this.onWay;
  }

  /** What turns the camp into the picture for whoever stands at the spot, as `lookOf` the camera does for the viewer. */
  get fromSpot(): Matrix {
    const { x, y, z, turn } = this.spot ?? NOWHERE;
    const eye = new Vector3(x, y, z);
    const ahead = Vector3.TransformNormal(Vector3.Forward(), Matrix.RotationY(radians(turn)));
    return Matrix.LookAtLH(eye, eye.add(ahead), Vector3.Up()).multiply(this.camera.getProjectionMatrix());
  }

  /** Whether the viewer has come to the spot they were led to. */
  get atSpot(): boolean {
    return this.led && this.onWay === 1;
  }

  /** How many metres of the ground before the viewer's band one pixel of a picture this high covers. */
  metresPerPixel(height: number): number {
    const { above, down } = lookoutAt(this.at.along);
    const away = above / Math.sin(Math.max(down, OPENING.usual / 4) + this.camera.fov / 6);
    return (2 * away * Math.tan(this.camera.fov / 2)) / Math.max(height, 1);
  }

  /** Comes nearer to where the viewer is bound; says whether they moved, or see more or less than before. */
  update(seconds: number, aspect: number): boolean {
    const resized = aspect !== this.aspect && Number.isFinite(aspect) && aspect > 0;
    if (resized) {
      this.aspect = aspect;
      const wanted = 2 * Math.atan(OPENING.half / Math.abs(WAY[0]?.z ?? 1) / aspect);
      this.camera.fov = Math.min(OPENING.most, Math.max(OPENING.usual, wanted));
    }
    const left = { along: this.bound.along - this.at.along, aside: this.bound.aside - this.at.aside };
    const there = Math.hypot(left.along, left.aside) < 0.001 && this.onWay === (this.led ? 1 : 0);
    if (there) return resized;
    this.onWay = Math.max(0, Math.min(1, this.onWay + (this.led ? 1 : -1) * (seconds / LED)));
    const share = 1 - LAG ** Math.min(seconds, 1);
    this.at = { along: this.at.along + left.along * share, aside: this.at.aside + left.aside * share };
    this.stand();
    return true;
  }

  /** Where the viewer is bound. */
  private get bound(): RoadSpot {
    return this.whereabouts.spot ?? COMING_IN;
  }

  private stand(): void {
    const { along, aside } = this.at;
    const { above, down } = lookoutAt(along);
    const ground = [-FELT, 0, FELT].reduce((sum, step) => sum + this.plan.heightAt({ x: 0, z: along + step }) / 3, 0);
    const { x, y, z, turn } = this.spot ?? NOWHERE;
    // Setting off and stopping gently.
    const share = this.onWay ** 2 * (3 - 2 * this.onWay);
    const mix = (road: number, spot: number) => road + (spot - road) * share;
    this.camera.position.set(mix(aside, x), mix(Math.max(0, ground) + above, y), mix(along, z));
    this.camera.rotation.set(mix(down, 0), mix(0, radians(turn)), 0);
  }
}

function radians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

function lookoutAt(z: number): Lookout {
  const next = Math.max(1, WAY.findIndex((lookout) => lookout.z >= z));
  const [from, to] = [WAY[next - 1] as Lookout, WAY[next] as Lookout];
  const share = Math.max(0, Math.min(1, (z - from.z) / (to.z - from.z)));
  const mix = (a: number, b: number) => a + (b - a) * share;
  return { z, above: mix(from.above, to.above), down: mix(from.down, to.down), aside: mix(from.aside, to.aside) };
}
