import { inThrees } from "../../space/box";
import { Matrix } from "../../space/matrix";
import type { Vector3 } from "../../space/vector3";
import type { Body } from "../body";
import { bodyPointsOf } from "../bodyPoints";

/** What swings about, and so doesn't say how far out the body is. */
export const ARMS = /^(upperarm|lowerarm|hand|thumb|index|middle|ring|pinky)_/;
const FLOATS_PER_MATRIX = 16;
/** The joints that its shoulders are at. */
const SHOULDERS = ["upperarm_l", "upperarm_r"];

/** A body at the first moment of a move, in which things are laid against it: its left is -x, up is y and it looks along z. */
export interface StandingBody {
  /** How high its shoulders are, in metres: what is on a back goes by those, as how tall somebody is counts their hat, and in pixel art a larger head. */
  readonly shoulders: number;
  /** Where one of its bones is; null for a body without it. */
  bone(name: string): Matrix | null;
  /** Points of its flesh and clothes, without those of these bones. */
  flesh(but: RegExp): readonly Vector3[];
}

/** A body with these parts shown, as it begins this clip; null for one that doesn't know it. */
export function standingIn(body: Body, show: readonly string[], clip: string): StandingBody | null {
  const row = body.clips.get(clip)?.start;
  if (row === undefined) return null;
  const held = body.rows.read(row);
  return {
    shoulders: shouldersOf(body, row),
    bone: (name) => {
      const places = body.sockets.get(name);
      return places ? Matrix.FromArray(places, row * FLOATS_PER_MATRIX) : null;
    },
    flesh: (but) => inThrees(bodyPointsOf(body, show, but).as(held)),
  };
}

function shouldersOf(body: Body, row: number): number {
  const heights = SHOULDERS.map((name) => body.joints[body.jointNames.indexOf(name)]?.[row * 3 + 1] ?? body.height);
  return heights.reduce((sum, height) => sum + height, 0) / heights.length;
}
