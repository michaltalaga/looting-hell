import { Matrix, Quaternion, Vector3 } from "@babylonjs/core";
import type { Litter } from "../onFoot/carrying";
import { LIES } from "../onFoot/carrying";
import { turnOf } from "./campModels";

/** A stretcher to be drawn. */
export interface LitterShown extends Litter {
  readonly model: string;
  /** How high the ground is where it is. */
  readonly height: number;
}

/** Where a joint of somebody is, by its bone's name; null while they aren't drawn. */
type JointOf = (id: string, bone: string) => Vector3 | null;

/** The bones that hold the ends of its poles. */
const HANDS = ["socket_hand_r", "socket_hand_l"] as const;
/** How high its poles are over its own feet, in metres: `pipeline/handling/bearers.py` and `pipeline/camp/sick.py` make the moves and the model for that. */
const POLES_HIGH = 0.3;

/** Where whoever lies on a stretcher is, from the middle of its foot end's side of the ground: on their back, head first. */
export const ON_LITTER: Matrix = Matrix.RotationY(Math.PI).multiply(Matrix.Translation(0, LIES.high, -LIES.aside));

/** Where a stretcher is: between the four hands that hold it, on the ground once it is set down, and on its way from the one to the other as they let go. Null while its bearers aren't drawn. */
export function litterPlace(litter: LitterShown, jointOf: JointOf): Matrix | null {
  const { at, height, sunk, held } = litter;
  const down = Matrix.RotationY(turnOf(at.turn)).multiply(Matrix.Translation(at.x, height - sunk, at.z));
  if (held <= 0) return down;
  const ends = [litter.front, litter.rear].map((id) => between(HANDS.map((hand) => jointOf(id, hand))));
  const [front, rear] = ends;
  if (!front || !rear) return null;
  const inHand = hungBetween(front, rear);
  return held >= 1 ? inHand : Matrix.DecomposeLerp(down, inHand, held);
}

/** Level from side to side, its poles along the line between its bearers' hands. The hands are as far before its middle as they are behind it. */
function hungBetween(front: Vector3, rear: Vector3): Matrix {
  const ahead = front.subtract(rear).normalize();
  const right = Vector3.Cross(Vector3.Up(), ahead).normalize();
  const up = Vector3.Cross(ahead, right);
  return Matrix.Compose(Vector3.One(), Quaternion.RotationQuaternionFromAxis(right, up, ahead), Vector3.Center(front, rear).subtract(up.scale(POLES_HIGH)));
}

function between([one, other]: readonly (Vector3 | null)[]): Vector3 | null {
  return one && other ? Vector3.Center(one, other) : null;
}
