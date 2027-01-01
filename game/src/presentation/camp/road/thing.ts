import type { Line } from "../../battle/room/lines";
import { Matrix } from "../../space/matrix";
import { Quaternion } from "../../space/quaternion";
import { Vector3 } from "../../space/vector3";
import type { Standing } from "./ground";

/** How far a thing sinks into the ground, in metres, so that no edge of it hangs over a slope: a model has no face at this height, as that would lie level with the ground and flicker through it. */
export const SUNK = 0.04;

/** How large a thing may be where it is to stand, in metres. */
export interface Fit {
  readonly wide: number;
  readonly tall: number;
  readonly deep: number;
}

/** How far something leans over its foot, in degrees: back, and aside to the right of whoever it faces. */
export interface Leaning {
  readonly back: number;
  readonly aside: number;
}

const UPRIGHT: Leaning = { back: 0, aside: 0 };
const RADIANS = Math.PI / 180;

/** A thing to put in the camp: which model, where, how high the ground is there, and how many times its size. */
export interface Thing extends Standing {
  readonly model: string;
  readonly height: number;
  readonly scale?: number;
  /** Upright when left out. */
  readonly leans?: Leaning;
  /** The room it is to fill where it stands, whatever its own size: it is as large as goes in there. */
  readonly fits?: Fit;
  /** Where people come near it, as a line and how far from that, in metres, for a thing so large that they never see most of it from nearby; all round it when left out. */
  readonly passed?: Line & { readonly clear: number };
  /** What of it is no higher than this over the ground is stepped over, in metres; as much as of anything else when left out. */
  readonly steppedOver?: number;
}

/** Many things of one model. */
export interface Things {
  readonly model: string;
  readonly at: readonly Omit<Thing, "model">[];
}

/** How many times its size a thing is to be to go into this room: never larger than it is. */
export const scaleFor = ({ wide, tall, deep }: Fit, size: Vector3): number => Math.min(1, wide / size.x, tall / size.y, deep / size.z);

/** Where a thing stands, turned, leaning and as large as it is there. */
export function placeMatrix({ x, z, turn, height, scale = 1, leans = UPRIGHT }: Omit<Thing, "model">): Matrix {
  return Matrix.Compose(new Vector3(scale, scale, scale), Quaternion.RotationYawPitchRoll(turnOf(turn), -leans.back * RADIANS, leans.aside * RADIANS), new Vector3(x, height - SUNK, z));
}

/** A turn as a scene counts it, in radians: 0 faces +Z, away from the viewer. */
export function turnOf(turn: number): number {
  return Math.PI - turn * RADIANS;
}

/** A place on the ground as a point of the scene. */
export function pointAt({ x, z }: { readonly x: number; readonly z: number }, height: number): Vector3 {
  return new Vector3(x, height, z);
}
