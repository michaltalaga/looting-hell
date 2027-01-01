import type { Eye, Sight } from "../../space/eye";
import { before, lookOf } from "../../space/eye";
import { Matrix, spotIn, wayIn } from "../../space/matrix";
import type { Spot } from "../../space/vector3";
import { Vector3 } from "../../space/vector3";
import type { CampView, Gaze, SpotSeen } from "../road/campView";
import { allowed, apartFrom, between, ENTRANCE, eyesOver, held, homeView, lookingAt, movedBy, nearerBy, overGraves, raisedBy, turnedBy, watching } from "../road/campView";
import type { GroundPoint } from "../road/ground";
import type { Lookout } from "../road/missionBoard";
import type { RoadPlan } from "../road/roadPlan";
import { GATE_FOOT } from "../road/roadPlan";
import type { Whereabouts } from "../road/whereabouts";

/** Whoever watches something for longer stops where they see it whole: as near as they are to come, and further back by such steps, in metres, until it fills no more than this share of the room it has in the picture, or they are as far as they go. */
const WATCHED = { step: 0.5, most: 40, fills: 0.86 } as const;
/** So many times over the viewer's gaze is set right by how far off the middle they still see something: a gaze straight at it is off by a little, as what is nearer looks larger. */
const AIMS = 4;
/** The ground is felt this far to each side, in metres, so that small rises don't shake the viewer. */
const FELT = 5;
/** The viewer's eyes stay so high over the ground, in metres, above everybody's heads; over a hump of it, which they don't feel, at least so high; and so far this side of the gate's own hill. */
const LEAST_HIGH = 2.1;
const OVER_HUMPS = 1;
const BEFORE_THE_GATE = 2;
/** What the viewer looks at is lost to them further down in the picture than this share of the way from its middle to its lower edge: they stand high over something then. */
const LOST_UNDER = 0.75;
/** Where the viewer would lose what they go up to, they go on past what is in the way, by so many notches of a wheel at a time, and by so many at most: all the way there. */
const PAST = { step: 0.5, most: 12 } as const;
/** How high the picture opens, in radians, on a screen wide enough; on a narrow one it opens until this much shows to each side of the band, in metres, but no more than this. */
const OPENING = { usual: 0.67, half: 9.5, most: 1.25, unsized: 0.8 } as const;
/** How quickly the viewer comes to where they are bound: this share of the way is left after a second when they are taken there, and when the player moves them by hand. */
const LAG = { taken: 0.002, byHand: 0.00001 } as const;
/** How fast they are taken there at most, in metres a second: the cemetery is a long way off. */
const FASTEST = 30;
/** Nearer to where they are bound than this, they are there, at the very spot whatever the pictures on the way were, and nearer than this as good as there: in metres and radians. */
const THERE = 0.001;
const AS_GOOD_AS_THERE = 0.4;
/** How long the way takes from the road up to a spot off it, or back, in seconds: at full speed from the start, as whoever clicked waits to be there, and ever slower towards its end. */
const LED = 1.1;
/** The ground is dragged along with the pointer, but where it lies far off, as if it were no further than this many times what is looked at, and as if it were seen at least so steeply, in radians. */
const DRAGGED = { furthest: 1.6, steepness: 0.2 } as const;
/** How far ahead of the viewer the ground is looked for, and in what steps, in metres. */
const LOOKED_FOR = { furthest: 130, step: 1 } as const;
const HALVINGS = 8;
const NOWHERE: Lookout = { x: 0, y: 0, z: 0, turn: 0 };
const MIDDLE: PicturePoint = { right: 0, up: 0 };
const NEAR = 0.5;
const FAR = 420;

/** A point of the picture, by how far right and up of its middle it is, as a share of the way to its edge. */
export interface PicturePoint {
  readonly right: number;
  readonly up: number;
}

/** A part of the picture, by its middle and how far from there it reaches to each side, as a share of the same way. */
export interface PicturePart extends PicturePoint {
  readonly wide: number;
  readonly high: number;
}

/** How high somebody has to be to pass over what stands at a place, in the scene, in metres. */
export type Headroom = (at: GroundPoint) => number;

/** Where the viewer's eyes are, and what they look at. */
interface Pose {
  readonly eye: Vector3;
  readonly aim: Vector3;
  /** How far to the right of straight up the road they look, and how far down, in radians. */
  readonly turn: number;
  readonly down: number;
  /** How much lower the view alone could have them before the ground, or what stands on it, held them up; less than 0 where it does. */
  readonly room: number;
}

/** The viewer's eye. The player moves it over the camp, up to things and back, and turns it to the sides; it never goes through anything, nor round behind what stands there. */
export class RoadCamera {
  /** The whole camp, as it is first seen. */
  readonly home: CampView;
  private readonly plan: RoadPlan;
  private readonly whereabouts: Whereabouts;
  private readonly headroom: Headroom;
  /** What the viewer looks at now, on their way to what they are bound to. */
  private at: CampView;
  private byHand = false;
  /** Where the eye is on that way, how high its picture opens, in radians, and how many times as wide as high that is; 0 until the picture has a size. */
  private stood: Pick<Eye, "at" | "turn" | "down"> = { at: Vector3.Zero(), turn: 0, down: 0 };
  private opening: number = OPENING.unsized;
  private aspect = 0;
  /** How far to the left of the road there is something to see, in metres. */
  private reach = 0;
  /** A spot off the road the viewer was led to, whether they are still wanted there, and how much of the way to it they are, from 0 to 1. */
  private spot: Lookout | null = null;
  private led = false;
  private onWay = 0;

  constructor(plan: RoadPlan, whereabouts: Whereabouts, headroom: Headroom = () => 0) {
    this.home = homeView(plan.gathers);
    this.plan = plan;
    this.whereabouts = whereabouts;
    this.headroom = headroom;
    this.at = this.bound;
    this.stand();
  }

  /** What the camp is seen through now. */
  get eye(): Eye {
    return { ...this.stood, opening: this.opening, aspect: this.aspect || 1, near: NEAR, far: FAR };
  }

  /** Moves the viewer as if the pointer dragged the ground along, this many pixels right and down from a point of a picture so high. */
  drag(right: number, down: number, from: PicturePoint, height: number): void {
    const { eye, aim } = this.poseFor(this.at);
    const { direction } = this.rayThrough(from);
    const level = Math.hypot(aim.x - eye.x, aim.z - eye.z);
    const slope = Math.atan2(this.evenGround(this.at) - this.evenGround(eye), level);
    const ahead = new Vector3(Math.sin(this.at.turn), 0, Math.cos(this.at.turn));
    const upright = ahead.scale(-Math.sin(slope)).add(new Vector3(0, Math.cos(slope), 0));
    const steepness = Math.max(-Vector3.Dot(direction, upright), DRAGGED.steepness);
    const off = Math.min(-Vector3.Dot(eye.subtract(aim), upright) / Math.min(Vector3.Dot(direction, upright), -Number.EPSILON), DRAGGED.furthest * Vector3.Distance(eye, aim));
    const perPixel = (2 * off * Vector3.Dot(direction, this.rayThrough(MIDDLE).direction) * Math.tan(this.opening / 2)) / Math.max(height, 1);
    this.steer(movedBy(this.bound, -right * perPixel, (down * perPixel) / steepness));
  }

  /** Moves the viewer so many metres to the right of where they look, and further on. */
  move(right: number, on: number): void {
    this.steer(movedBy(this.bound, right, on));
  }

  /** Has the viewer look from further to the side, more than 0 to see what is on the right, and from higher, in radians; no further to the side than what they look at is seen from. */
  look(turn: number, tilt: number): void {
    const turned = turnedBy(this.bound, turn, tilt);
    this.steer(this.sees(this.bound) && !this.sees(turned) ? turnedBy(this.bound, 0, tilt) : turned);
  }

  /** Goes so many notches of a wheel straight up, or down for less than 0, looking the same way. */
  raise(notches: number): void {
    this.steer(raisedBy(this.bound, notches, this.poseFor(this.bound).room));
  }

  /** Goes so many notches of a wheel nearer to a point, or to what the viewer looks at, or further back; at once past whatever they would have to look over, and where that is all there is, only as near as they still see it. */
  nearer(notches: number, to: Spot | null): void {
    const nearerStill = (more: number) => nearerBy(this.bound, notches + more, to && this.spotAt(to), this.home);
    const isLost = notches > 0 && this.isInTheOpen(this.bound) && !this.isInTheOpen(nearerStill(0));
    this.steer(isLost ? (this.pastWhatHides(nearerStill) ?? this.beforeWhatHides(nearerStill, notches) ?? this.bound) : nearerStill(0));
  }

  /** Walks to where something on the ground, or so many metres up, is seen from near. */
  see(at: GroundPoint, climbed = 0): void {
    const view = lookingAt(this.bound, at, climbed);
    this.goTo(this.pastWhatHides((more) => nearerBy(view, more, null, this.home)) ?? view);
  }

  /** Walks to where the graves dug last are seen. */
  seeGraves(): void {
    this.goTo(overGraves(this.reach));
  }

  /** Walks to as near as something with these corners is seen whole, but no nearer than so many metres, and turns to it, so that it is in the middle of this part of the picture and nowhere outside. */
  watch(corners: readonly Vector3[], part: PicturePart, nearest: number): void {
    const [low, high] = [corners.reduce((one, other) => Vector3.Minimize(one, other)), corners.reduce((one, other) => Vector3.Maximize(one, other))];
    const middle = this.spotAt(Vector3.Center(low, high));
    this.byHand = false;
    for (let away = nearest; away <= WATCHED.most; away += WATCHED.step) {
      const view = watching(middle, away, this.home);
      const { gaze, seen } = this.aimed(view, corners, part);
      this.whereabouts.view = { ...view, gaze };
      if (seen && seen.wide <= part.wide * WATCHED.fills && seen.high <= part.high * WATCHED.fills) return;
    }
  }

  /** Walks to a view, or as near to it as the camp lets the viewer. */
  goTo(view: CampView): void {
    this.byHand = false;
    this.whereabouts.view = allowed(view, this.reach, this.home);
  }

  /** Is at a view at once, or as near to it as the camp lets the viewer. */
  cutTo(view: CampView): void {
    this.goTo(view);
    this.at = this.bound;
    this.stand();
  }

  /** Lets the viewer go this many metres to the left of the road, where the graves are, which grow in number. */
  reachLeft(metres: number): void {
    this.reach = metres;
  }

  /** Leads the viewer off the road to a spot, where they stay until let back; at once, or as a walk. */
  lead(spot: Lookout, atOnce: boolean): void {
    this.led = true;
    if (atOnce) this.onWay = 1;
    this.spot = spot;
    this.stand();
  }

  /** Lets the viewer walk back to where they are bound on the road, or has them there at once. Whoever stands at the spot goes straight there, not by where on the road they had left for it. */
  letBack(atOnce: boolean): void {
    this.led = false;
    if (atOnce || this.onWay === 1) this.at = this.bound;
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
    const { turn, ...at } = this.spot ?? NOWHERE;
    return lookOf({ ...this.eye, at, turn: radians(turn), down: 0 });
  }

  /** Whether the viewer has come to the spot they were led to. */
  get atSpot(): boolean {
    return this.led && this.onWay === 1;
  }

  /** The way the viewer looks through a point of the picture. */
  rayThrough({ right, up }: PicturePoint): Sight {
    const high = Math.tan(this.opening / 2);
    const way = new Vector3(right * high * this.aspect, up * high, 1);
    const { at, turn, down } = this.stood;
    return { origin: Vector3.of(at), direction: wayIn(way, Matrix.RotationYawPitchRoll(turn, down, 0)).normalize(), reach: LOOKED_FOR.furthest };
  }

  /** Where the ground is met on such a way, or null where it isn't. */
  groundMet({ origin, direction, reach }: Sight): Vector3 | null {
    const pointAt = (off: number) => origin.add(direction.scale(off));
    const isUnder = (off: number) => {
      const point = pointAt(off);
      return point.y < this.plan.heightAt(point);
    };
    for (let off: number = LOOKED_FOR.step; off <= reach; off += LOOKED_FOR.step) {
      if (!isUnder(off)) continue;
      let [over, under] = [off - LOOKED_FOR.step, off];
      for (let halving = 0; halving < HALVINGS; halving += 1) {
        const middle = (over + under) / 2;
        if (isUnder(middle)) under = middle;
        else over = middle;
      }
      return pointAt(under);
    }
    return null;
  }

  /** Comes nearer to where the viewer is bound; says whether they moved, or see more or less than before. */
  update(seconds: number, aspect: number): boolean {
    const resized = aspect !== this.aspect && Number.isFinite(aspect) && aspect > 0;
    if (resized) {
      this.aspect = aspect;
      this.opening = held(2 * Math.atan(OPENING.half / ENTRANCE.off / aspect), OPENING.usual, OPENING.most);
    }
    const left = apartFrom(this.at, this.bound);
    if (left === 0 && this.onWay === (this.led ? 1 : 0)) return resized;
    this.onWay = slowingTo(this.led ? 1 : 0, this.onWay, seconds / LED);
    const lag = this.byHand ? LAG.byHand : LAG.taken;
    const fastest = this.byHand ? 1 : (FASTEST * seconds) / Math.max(left, THERE);
    this.at = left < THERE ? this.bound : between(this.at, this.bound, Math.min(1 - lag ** Math.min(seconds, 1), fastest));
    this.stand();
    return true;
  }

  /** Whether it is known how wide the viewer's picture is, and so what is seen in it. */
  get hasPicture(): boolean {
    return this.aspect > 0;
  }

  /** Whether the viewer is where they are bound, or as good as there. */
  get isThere(): boolean {
    return apartFrom(this.at, this.bound) < AS_GOOD_AS_THERE;
  }

  /** What the viewer is bound to look at: the same view until they are bound for another. */
  get bound(): CampView {
    return this.whereabouts.view ?? this.home;
  }

  /** Has the viewer stand where they are now, and as high as what stands there needs, which may have changed. */
  stand(): void {
    const { eye, turn, down } = this.poseFor(this.at);
    const spot = this.spot ?? NOWHERE;
    const mix = (road: number, off: number) => road + (off - road) * this.onWay;
    this.stood = { at: new Vector3(mix(eye.x, spot.x), mix(eye.y, spot.y), mix(eye.z, spot.z)), turn: mix(turn, radians(spot.turn)), down: mix(down, 0) };
  }

  /** The gaze that has something, looked at like this, in the middle of this part of the picture, and which part of it that takes; null for what isn't all before the viewer. */
  private aimed(view: CampView, corners: readonly Vector3[], part: PicturePart): { readonly gaze: Gaze; readonly seen: PicturePart | null } {
    const { eye, turn, down } = this.poseFor(view);
    const high = Math.tan(this.opening / 2);
    const opening = { high, wide: high * this.aspect };
    let gaze: Gaze = { turn: 0, down: 0 };
    const taken = () => partTaken(corners, eye, { turn: turn + gaze.turn, down: down + gaze.down }, opening);
    let seen = taken();
    for (let aim = 0; aim < AIMS && seen; aim++) {
      gaze = {
        turn: gaze.turn + Math.atan(seen.right * opening.wide) - Math.atan(part.right * opening.wide),
        down: gaze.down + Math.atan(part.up * opening.high) - Math.atan(seen.up * opening.high),
      };
      seen = taken();
    }
    return { gaze, seen };
  }

  private steer(view: CampView): void {
    this.goTo(view);
    this.byHand = true;
  }

  /** The first view on the way nearer in which the viewer sees what they go up to; `nearer`: the view so many notches further on. */
  private pastWhatHides(nearer: (more: number) => CampView): CampView | undefined {
    return Array.from({ length: PAST.most / PAST.step + 1 }, (_, step) => nearer(step * PAST.step)).find((view) => this.isInTheOpen(view));
  }

  /** The last view on the way so many notches nearer in which the viewer still sees what they go up to. */
  private beforeWhatHides(nearer: (more: number) => CampView, notches: number): CampView | undefined {
    return Array.from({ length: Math.ceil(notches / PAST.step) }, (_, step) => nearer(-(step + 1) * PAST.step)).find((view) => this.isInTheOpen(view));
  }

  /** Whether nothing has the viewer stand so high that they lose what they look at; that they went up themselves doesn't count, as they come down again on the way there. */
  private isInTheOpen(view: CampView): boolean {
    return this.sees({ ...view, raised: 0 });
  }

  /** Whether the viewer has what they look at in the picture, not lost under it as they stand high over something. */
  private sees(view: CampView): boolean {
    const { eye, aim, down } = this.poseFor(allowed(view, this.reach, this.home));
    return Math.atan2(eye.y - aim.y, Math.hypot(aim.x - eye.x, aim.z - eye.z)) - down < (LOST_UNDER * this.opening) / 2;
  }

  /** The viewer stands over what they look at by the view alone, so they rise with the ground. Whatever has them stand higher still changes how high they are, never how far down they look. */
  private poseFor(view: CampView): Pose {
    const { x, z, up, turn, tilt, gaze } = view;
    const { level, high } = eyesOver(view);
    const aim = new Vector3(x, this.evenGround(view) + up, z);
    const at = { x: x - Math.sin(turn) * level, z: Math.min(z - Math.cos(turn) * level, GATE_FOOT - BEFORE_THE_GATE) };
    const least = Math.max(this.evenGround(at) + LEAST_HIGH, this.headroom(at), this.plan.heightAt(at) + OVER_HUMPS);
    const eye = new Vector3(at.x, Math.max(aim.y + high, least), at.z);
    return { eye, aim, turn: Math.atan2(aim.x - eye.x, aim.z - eye.z) + (gaze?.turn ?? 0), down: tilt + (gaze?.down ?? 0), room: aim.y + high - least };
  }

  /** How high the ground is about a place, small rises, the stream's bed and what was levelled for a building evened out, in metres. */
  private evenGround({ x, z }: GroundPoint): number {
    const felt = [{ x, z }, { x: x - FELT, z }, { x: x + FELT, z }, { x, z: z - FELT }, { x, z: z + FELT }];
    return Math.max(0, felt.reduce((sum, at) => sum + this.plan.heightAt(at) / felt.length, 0));
  }

  private spotAt(point: Spot): SpotSeen {
    return { x: point.x, z: point.z, up: point.y - this.evenGround(point) };
  }
}

/** The part of the picture that something with these corners takes for whoever looks this way, whose picture opens so far to each side of its middle, a metre away; null if any of it isn't before them. */
function partTaken(corners: readonly Vector3[], at: Vector3, { turn, down }: Gaze, opening: { readonly wide: number; readonly high: number }): PicturePart | null {
  const look = before({ at, turn, down });
  const points = corners.map((corner) => spotIn(corner, look));
  if (points.some(({ z }) => z < NEAR)) return null;
  const [rights, ups] = [points.map(({ x, z }) => x / z / opening.wide), points.map(({ y, z }) => y / z / opening.high)];
  const [left, right, low, high] = [Math.min(...rights), Math.max(...rights), Math.min(...ups), Math.max(...ups)];
  return { right: (left + right) / 2, up: (low + high) / 2, wide: (right - left) / 2, high: (high - low) / 2 };
}

function radians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/** How far along a way from 0 to 1 one is a moment after being at `at`, bound for one of its ends: fastest where they set out and at rest just as they arrive. `share`: how much of the time for the whole way has passed. */
function slowingTo(end: 0 | 1, at: number, share: number): number {
  const left = Math.max(0, Math.sqrt(Math.abs(end - at)) - share) ** 2;
  return end === 1 ? 1 - left : left;
}
