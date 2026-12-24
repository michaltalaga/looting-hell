import { Matrix, Vector3 } from "@babylonjs/core";
import type { BakedBody } from "./bakedBody";

/** The bones a fighter strikes with. */
const HANDS = ["socket_hand_r", "socket_hand_l"];
const FLOATS_PER_MATRIX = 16;
/** What strikes has arrived once it is this near to as far as it ever gets, in metres. */
const ARRIVED = 0.05;

/** What a hand holds: the hand's bone, and the corners of the thing in that bone's own axes. */
export interface InHand {
  readonly bone: string;
  readonly corners: readonly Vector3[];
}

/** How far ahead of its spot a body gets with what it holds, in metres: in each row of a clip, from its first, and at most. */
export interface Reach {
  readonly byRow: readonly number[];
  readonly furthest: number;
  /** The row, from the clip's first, in which it first gets that far: when a blow is seen to land. A gun held out all along is there at once, and its clip is the shot itself. */
  readonly arrives: number;
}

/**
 * How far a body reaches while it plays a clip: with what it holds, or with its bare hands where it holds nothing.
 * It is measured on the models themselves, so a new weapon needs nothing said about it.
 * What sinks into the ground is out of sight, so it doesn't count.
 */
export function reachIn(body: BakedBody, clip: string, held: readonly InHand[]): Reach {
  const rows = body.clips.get(clip);
  if (!rows) return { byRow: [], furthest: 0, arrives: 0 };
  const inHands = held.filter(({ bone }) => HANDS.includes(bone));
  const strikes = inHands.length > 0 ? inHands : HANDS.map((bone) => ({ bone, corners: [Vector3.Zero()] }));
  const byRow = Array.from({ length: rows.end - rows.start + 1 }, (_, index) => Math.max(0, ...strikes.map((strike) => reachAt(body, rows.start + index, strike))));
  const furthest = Math.max(0, ...byRow);
  return { byRow, furthest, arrives: byRow.findIndex((reach) => reach >= furthest - ARRIVED) };
}

function reachAt(body: BakedBody, row: number, { bone, corners }: InHand): number {
  const socket = body.sockets.get(bone);
  if (!socket) return 0;
  const place = Matrix.FromArray(socket, row * FLOATS_PER_MATRIX);
  const at = new Vector3();
  let furthest = 0;
  for (const corner of corners) {
    Vector3.TransformCoordinatesToRef(corner, place, at);
    if (at.y > 0) furthest = Math.max(furthest, at.z);
  }
  return furthest;
}
