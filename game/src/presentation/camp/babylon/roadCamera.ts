import { Matrix, TargetCamera, Vector3 } from "@babylonjs/core";
import type { Scene } from "@babylonjs/core";
import type { Lookout as Spot } from "../road/missionBoard";
import type { GroundPoint } from "../road/ground";
import type { RoadPlan } from "../road/roadPlan";
import type { Gaze, RoadSpot, Whereabouts } from "../road/whereabouts";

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
/** On the viewer's side of the stream they may step to the left as far as the cemetery; this open is the way there: all of it until here along the road, and none from there on. */
const TO_THE_GRAVES = { whole: -6, gone: 10 } as const;
/** Over the graves the viewer rises by so much, in metres, and looks further down, so that no row hides the next, and stops this much further from a grave they go to look at; it begins this far to the left of the road and is done by there. */
const OVER_GRAVES = { from: 11, until: 21, above: 3.6, down: 0.24, back: 6.5 } as const;
/** Where the viewer stands at first: at the foot of the way. */
export const COMING_IN: RoadSpot = { along: WAY[0]?.z ?? 0, aside: 0 };
/** How far before something the viewer stops who goes to look at it, in metres. */
const LOOKED_AT_FROM = 13;
/** Whoever watches something for longer stops where they see it whole: no nearer than the first of these, in metres, and further back by such steps until it fills no more than this share of the room it has in the picture, or they are as far as they go. */
const WATCHED = { from: 15, step: 0.5, most: 40, fills: 0.86 } as const;
/** So many times over the viewer's gaze is set right by how far off the middle they still see something: a gaze straight at it is off by a little, as what is nearer looks larger. */
const AIMS = 4;
/** This near to where they are bound the viewer is as good as there: how far, in metres, and how far their gaze has to turn yet, in radians, all in one. */
const AS_GOOD_AS_THERE = 0.4;
/** The ground under the viewer is felt this far ahead and behind, in metres, so that small rises don't shake them. */
const FELT = 5;
/** How high the picture opens, in radians, on a screen wide enough; on a narrow one it opens until this much shows to each side of the band, in metres, but no more than this. */
const OPENING = { usual: 0.67, half: 9.5, most: 1.25 } as const;
/** How quickly the viewer comes to where they are bound: this share of the way is left after a second. */
const LAG = 0.002;
/** How fast they go at most, in metres a second: the cemetery is a long way off. */
const FASTEST = 30;
/** How long the way takes from the road up to a spot off it, or back, in seconds. */
const LED = 1.1;
/** Straight up the road, as far down as usual. */
const AHEAD: Gaze = { turn: 0, down: 0 };
const NOWHERE: Spot = { x: 0, y: 0, z: 0, turn: 0 };
const NEAR = 0.5;
const FAR = 420;

/** A part of the picture: how far right and up of the picture's own middle its middle is, and how far from there it reaches to each side, all as a share of the way to the picture's edge. */
export interface PicturePart {
  readonly right: number;
  readonly up: number;
  readonly wide: number;
  readonly high: number;
}

/** The viewer's eye, which walks up and down the road and steps aside from it, and never goes through anything. */
export class RoadCamera {
  readonly camera: TargetCamera;
  private readonly plan: RoadPlan;
  private readonly whereabouts: Whereabouts;
  /** Where the viewer is. */
  private at: RoadSpot;
  private aspect = 0;
  /** How far to the left of the road there is something to see, in metres. */
  private reach = 0;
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
    this.goTo({ along: this.bound.along + along, aside: this.bound.aside + aside });
  }

  /** Walks to where something on the ground is seen from near. */
  see({ x, z }: GroundPoint): void {
    this.goTo({ along: z - LOOKED_AT_FROM - OVER_GRAVES.back * overGraves(x), aside: x });
  }

  /** Walks to as near as something with these corners is seen whole, and turns to it, so that it is in the middle of this part of the picture and nowhere outside. */
  watch(corners: readonly Vector3[], part: PicturePart): void {
    const [low, high] = [corners.reduce((one, other) => Vector3.Minimize(one, other)), corners.reduce((one, other) => Vector3.Maximize(one, other))];
    const middle = Vector3.Center(low, high);
    for (let back: number = WATCHED.from; back <= WATCHED.most; back += WATCHED.step) {
      this.goTo({ along: middle.z - back, aside: middle.x });
      const { gaze, seen } = this.aimed(this.bound, middle, corners, part);
      this.whereabouts.spot = { ...this.bound, gaze };
      if (seen && seen.wide <= part.wide * WATCHED.fills && seen.high <= part.high * WATCHED.fills) return;
    }
  }

  /** Walks to a spot, or as near to it as the road lets the viewer. */
  goTo({ along, aside }: RoadSpot): void {
    const [first, last] = [WAY[0] as Lookout, WAY.at(-1) as Lookout];
    const z = Math.max(first.z, Math.min(last.z, along));
    const { aside: right } = lookoutAt(z);
    const left = right + Math.max(0, this.reach - right) * (1 - shareOf(z, TO_THE_GRAVES.whole, TO_THE_GRAVES.gone));
    this.whereabouts.spot = { along: z, aside: Math.max(-left, Math.min(right, aside)) };
  }

  /** Lets the viewer step this many metres to the left of the road, where the graves are, which grow in number. */
  reachLeft(metres: number): void {
    this.reach = metres;
  }

  /** How far to the left of the road the viewer may step, where the graves are. */
  get leftmost(): number {
    return this.reach;
  }

  /** Leads the viewer off the road to a spot, where they stay until let back; at once, or as a walk. */
  lead(spot: Spot, atOnce: boolean): void {
    this.led = true;
    if (atOnce) this.onWay = 1;
    this.spot = spot;
    this.stand();
  }

  /** Lets the viewer walk back to where they were on the road, or has them there at once. */
  letBack(atOnce: boolean): void {
    this.led = false;
    if (!atOnce) return;
    this.onWay = 0;
    this.stand();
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
    const { above, down } = seenFrom(this.at);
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
    const { left } = this;
    const gaze = this.at.gaze ?? AHEAD;
    const there = Math.hypot(...Object.values(left)) < 0.001 && this.onWay === (this.led ? 1 : 0);
    if (there) return resized;
    this.onWay = Math.max(0, Math.min(1, this.onWay + (this.led ? 1 : -1) * (seconds / LED)));
    const share = Math.min(1 - LAG ** Math.min(seconds, 1), (FASTEST * seconds) / Math.max(Math.hypot(left.along, left.aside), 0.001));
    this.at = { along: this.at.along + left.along * share, aside: this.at.aside + left.aside * share, gaze: { turn: gaze.turn + left.turn * share, down: gaze.down + left.down * share } };
    this.stand();
    return true;
  }

  /** Whether the viewer is where they are bound, or as good as there. */
  get isThere(): boolean {
    return Math.hypot(...Object.values(this.left)) < AS_GOOD_AS_THERE;
  }

  /** Where the viewer is bound: the same spot until they are bound for another. */
  get bound(): RoadSpot {
    return this.whereabouts.spot ?? COMING_IN;
  }

  /** How far the viewer still has to go, and to turn. */
  private get left(): Omit<RoadSpot, "gaze"> & Gaze {
    const [gaze, wanted] = [this.at.gaze ?? AHEAD, this.bound.gaze ?? AHEAD];
    return { along: this.bound.along - this.at.along, aside: this.bound.aside - this.at.aside, turn: wanted.turn - gaze.turn, down: wanted.down - gaze.down };
  }

  /** The gaze from a spot that has something in the middle of this part of the picture, and which part of it that takes; null for what isn't all before the viewer. */
  private aimed(spot: RoadSpot, middle: Vector3, corners: readonly Vector3[], part: PicturePart): { readonly gaze: Gaze; readonly seen: PicturePart | null } {
    const eye = new Vector3(spot.aside, this.eyeAt(spot), spot.along);
    const opening = { high: Math.tan(this.camera.fov / 2), wide: Math.tan(this.camera.fov / 2) * this.aspect };
    const to = middle.subtract(eye);
    let [turn, down] = [Math.atan2(to.x, to.z), Math.atan2(-to.y, Math.hypot(to.x, to.z))];
    let seen = partTaken(corners, eye, { turn, down }, opening);
    for (let aim = 0; aim < AIMS && seen; aim++) {
      turn += Math.atan(seen.right * opening.wide) - Math.atan(part.right * opening.wide);
      down += Math.atan(part.up * opening.high) - Math.atan(seen.up * opening.high);
      seen = partTaken(corners, eye, { turn, down }, opening);
    }
    return { gaze: { turn, down: down - seenFrom(spot).down }, seen };
  }

  private stand(): void {
    const { along, aside, gaze = AHEAD } = this.at;
    const { x, y, z, turn } = this.spot ?? NOWHERE;
    const share = gently(this.onWay);
    const mix = (road: number, spot: number) => road + (spot - road) * share;
    this.camera.position.set(mix(aside, x), mix(this.eyeAt(this.at), y), mix(along, z));
    this.camera.rotation.set(mix(seenFrom(this.at).down + gaze.down, 0), mix(gaze.turn, radians(turn)), 0);
  }

  /** How high the eyes of a viewer at a spot are. */
  private eyeAt(spot: RoadSpot): number {
    const ground = [-FELT, 0, FELT].reduce((sum, step) => sum + this.plan.heightAt({ x: 0, z: spot.along + step }) / 3, 0);
    return Math.max(0, ground) + seenFrom(spot).above;
  }
}

/** The part of the picture that something with these corners takes for whoever looks this way, whose picture opens so far to each side of its middle, a metre away; null if any of it isn't before them. */
function partTaken(corners: readonly Vector3[], eye: Vector3, { turn, down }: Gaze, opening: { readonly wide: number; readonly high: number }): PicturePart | null {
  const look = Matrix.RotationYawPitchRoll(turn, down, 0).multiply(Matrix.Translation(eye.x, eye.y, eye.z)).invert();
  const points = corners.map((corner) => Vector3.TransformCoordinates(corner, look));
  if (points.some(({ z }) => z < NEAR)) return null;
  const [rights, ups] = [points.map(({ x, z }) => x / z / opening.wide), points.map(({ y, z }) => y / z / opening.high)];
  const [left, right, low, high] = [Math.min(...rights), Math.max(...rights), Math.min(...ups), Math.max(...ups)];
  return { right: (left + right) / 2, up: (low + high) / 2, wide: (right - left) / 2, high: (high - low) / 2 };
}

function radians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/** How high over the ground a viewer at a spot is, and how far down they look. */
function seenFrom({ along, aside }: RoadSpot): Pick<Lookout, "above" | "down"> {
  const { above, down } = lookoutAt(along);
  const over = overGraves(aside);
  return { above: above + OVER_GRAVES.above * over, down: down + OVER_GRAVES.down * over };
}

/** How much of the way from the road to over the graves is done this far aside, from 0 to 1. */
function overGraves(aside: number): number {
  return gently(shareOf(-aside, OVER_GRAVES.from, OVER_GRAVES.until));
}

/** How far a value has come from one end to the other, from 0 to 1. */
function shareOf(value: number, from: number, to: number): number {
  return Math.max(0, Math.min(1, (value - from) / (to - from)));
}

/** From 0 to 1, setting off and stopping gently. */
function gently(share: number): number {
  return share ** 2 * (3 - 2 * share);
}

function lookoutAt(z: number): Lookout {
  const next = Math.max(1, WAY.findIndex((lookout) => lookout.z >= z));
  const [from, to] = [WAY[next - 1] as Lookout, WAY[next] as Lookout];
  const share = shareOf(z, from.z, to.z);
  const mix = (a: number, b: number) => a + (b - a) * share;
  return { z, above: mix(from.above, to.above), down: mix(from.down, to.down), aside: mix(from.aside, to.aside) };
}
