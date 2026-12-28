import type { Place } from "./matrix";
import { Matrix, spotIn } from "./matrix";
import type { Spot } from "./vector3";
import { Vector3 } from "./vector3";

/** The eye that a scene is seen through: where it is, which way it looks and how much of the scene it sees. Whatever draws the scene looks through it. */
export interface Eye {
  readonly at: Spot;
  /** How far to the right of straight ahead it looks, and how far down, in radians. */
  readonly turn: number;
  readonly down: number;
  /** How high its picture opens, in radians, and how many times as wide as high that is. */
  readonly opening: number;
  readonly aspect: number;
  /** Nothing nearer than the one is seen, nor further than the other, in metres. */
  readonly near: number;
  readonly far: number;
}

/** A way that somebody looks: from where, which way, a metre of it, and how far, in metres. */
export interface Sight {
  readonly origin: Vector3;
  readonly direction: Vector3;
  readonly reach: number;
}

/** A spot of a picture, in its pixels from the top left corner, and how deep it lies there, from 0, where the nearest is seen, to 1. */
export type SeenAt = Vector3;

/** Turns the scene into what somebody there, looking so far to the right and down, has before them: how far to their right it is, over them and ahead. */
export function before({ at, turn, down }: Pick<Eye, "at" | "turn" | "down">): Matrix {
  return Matrix.Invert(Matrix.RotationYawPitchRoll(turn, down, 0).multiply(Matrix.Translation(at.x, at.y, at.z)));
}

/** Turns what an eye has before it into its picture, from -1 to 1 each way. */
export function flattened({ opening, aspect, near, far }: Pick<Eye, "opening" | "aspect" | "near" | "far">): Matrix {
  return Matrix.PerspectiveFovLH(opening, aspect, near, far);
}

/** Turns the scene into the picture that an eye has of it. */
export const lookOf = (eye: Eye): Matrix => before(eye).multiply(flattened(eye));

/** Finds where things are seen in a picture this large, in pixels; null for what isn't before the viewer. `look` turns the scene into the picture (`lookOf`). */
export function seenBy(look: Place, wide: number, high: number): (at: Spot) => SeenAt | null {
  return (at) => {
    const { x, y, z } = spotIn(at, look);
    const deep = (z + 1) / 2;
    return deep > 0 && deep < 1 ? new Vector3(((x + 1) / 2) * wide, ((1 - y) / 2) * high, deep) : null;
  };
}
