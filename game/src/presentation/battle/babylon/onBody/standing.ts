import { Matrix } from "../../../space/matrix";
import type { Vector3 } from "../../../space/vector3";
import type { BakedBody } from "../bakedBody";
import { bodyPointsOf } from "../bodyPoints";
import { inThrees } from "./corners";

/** What swings about, and so doesn't say how far out the body is. */
export const ARMS = /^(upperarm|lowerarm|hand|thumb|index|middle|ring|pinky)_/;
const FLOATS_PER_MATRIX = 16;

/** A body at the first moment of a move, in which things are laid against it: its left is -x, up is y and it looks along z. */
export interface StandingBody {
  readonly height: number;
  /** Where one of its bones is; null for a body without it. */
  bone(name: string): Matrix | null;
  /** Points of its flesh and clothes, without those of these bones. */
  flesh(but: RegExp): readonly Vector3[];
}

/** A body with these parts shown, as it begins this clip; null for one that doesn't know it. */
export function standingIn(body: BakedBody, show: readonly string[], clip: string): StandingBody | null {
  const row = body.clips.get(clip)?.start;
  if (row === undefined) return null;
  const held = body.rows.read(row);
  return {
    height: body.height,
    bone: (name) => {
      const places = body.sockets.get(name);
      return places ? Matrix.FromArray(places, row * FLOATS_PER_MATRIX) : null;
    },
    flesh: (but) => inThrees(bodyPointsOf(body, show, but).as(held)),
  };
}
