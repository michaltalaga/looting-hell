import { Vector3 } from "@babylonjs/core";
import type { Animation, TransformNode } from "@babylonjs/core";

/** What a hand's bone notes in its model: how many times as large it is as moves have it (`GROWN_BY` in `pipeline/dressed/proportions.py`). */
interface HandNote {
  readonly gltf?: { readonly extras?: { readonly grown?: number } };
}

/**
 * How much further than moves have it the middle of a closed hand is, in the hand's own axes. Pixel art has larger hands,
 * grown about the wrist, while moves say where a wrist goes for hands of a usual size: with the wrists there, a second hand
 * closes beside what the first one holds, and not round it.
 */
export function beyondReach(hand: TransformNode, fist: Vector3): Vector3 {
  const { grown = 1 } = (hand.metadata as HandNote | null)?.gltf?.extras ?? {};
  return fist.scale(1 - 1 / grown);
}

/** A move of another model, made for hands of a usual size, as it moves this bone: what a larger hand holds goes as much further out as the middle of that hand is. */
export function inLargerHand(move: Animation, bone: TransformNode): Animation {
  if (move.targetProperty !== "position" || !/socket_hand_[lr]$/.test(bone.name)) return move;
  const beyond = beyondReach(bone.parent as TransformNode, bone.position);
  if (beyond.lengthSquared() === 0) return move;
  const larger = move.clone();
  larger.setKeys(move.getKeys().map((key) => ({ ...key, value: (key.value as Vector3).add(beyond) })));
  return larger;
}
