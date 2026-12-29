import { Matrix, Vector3 } from "@babylonjs/core";
import { SOCKET_HAND } from "../../fighterFigure";
import { boxOf } from "./corners";
import type { StandingBody } from "./standing";
import { ARMS } from "./standing";

const OTHER_HAND = "socket_hand_l";
/** How high over the foot of its sides the hands are: this share of how tall those are, and no higher than this, in metres. */
const HOLDS_AT = { share: 0.5, most: 0.6 } as const;
/** What lies further out to its sides than this share is what the hands hold: its edges, or handles that stand out from them. */
const EDGES = 0.9;
/** And than this, its back, which the belly keeps out of: a strut in its middle isn't. */
const BACK = 0.7;
/** How deep it presses into what they wear, and how far from its front or back the hands stay at least, in metres. */
const PRESSED_IN = 0.03;
const HANDS_ON_IT = 0.04;
/** A model's corners are mirrored left to right against the board; its front looks ahead. */
const MIRRORED = Matrix.Scaling(-1, 1, 1);

/**
 * Where something is that somebody has both arms round: between their hands, which hold it by its sides, and as far out as their
 * belly and clothes have it. Such things are made as wide as those hands are apart. Null for a body without two hands.
 */
export function huggedBy(body: StandingBody, corners: readonly Vector3[]): Matrix | null {
  const [bone, other] = [body.bone(SOCKET_HAND), body.bone(OTHER_HAND)];
  if (!bone || !other) return null;
  const hands = bone.getTranslation().add(other.getTranslation()).scaleInPlace(0.5);
  const { min, max } = boxOf(corners);
  const [middle, wide] = [(min.x + max.x) / 2, (max.x - min.x) / 2];
  const beyond = (share: number) => [corners.filter(({ x }) => x <= middle - wide * share), corners.filter(({ x }) => x >= middle + wide * share)] as const;
  const sides = beyond(EDGES);
  // Something may be far taller in its middle than at its sides, as a relic on its cushion is, or at one side than at the other, and there is nothing beside that for both hands to hold.
  const top = Math.min(...sides.map((side) => boxOf(side).max.y));
  const edges = sides.flat();
  const depth = boxOf(edges);
  const high = depth.min.y + Math.min((top - depth.min.y) * HOLDS_AT.share, HOLDS_AT.most);
  const y = hands.y - high;
  const belly = body.flesh(ARMS).filter((spot) => Math.abs(spot.x - hands.x) <= wide && spot.y >= y + min.y && spot.y <= y + max.y).reduce((out, { z }) => Math.max(out, z), 0);
  const between = hands.z - depthAt(edges, high);
  const clearOfBelly = belly - PRESSED_IN - boxOf(beyond(BACK).flat()).min.z;
  const z = Math.max(between, Math.min(clearOfBelly, hands.z - HANDS_ON_IT - depth.min.z));
  return MIRRORED.multiply(Matrix.Translation(hands.x + middle, y, z)).multiply(Matrix.Invert(bone));
}

/** How far ahead of its own middle a thing's edges are at this height, going by the line through all their corners: a painting leans back. */
function depthAt(edges: readonly Vector3[], high: number): number {
  const mean = edges.reduce((sum, corner) => sum.addInPlace(corner), new Vector3()).scaleInPlace(1 / edges.length);
  const total = (of: (corner: Vector3) => number) => edges.reduce((sum, corner) => sum + of(corner), 0);
  const [together, apart] = [total(({ y, z }) => (y - mean.y) * (z - mean.z)), total(({ y }) => (y - mean.y) ** 2)];
  return mean.z + (apart > 0 ? together / apart : 0) * (high - mean.y);
}
