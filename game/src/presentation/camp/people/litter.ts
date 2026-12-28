import { SOCKETS } from "../../../domain/model/look";
import { Matrix, spotIn } from "../../space/matrix";
import { Quaternion } from "../../space/quaternion";
import { Vector3 } from "../../space/vector3";
import type { Litter } from "../onFoot/carrying";
import { LIES } from "../onFoot/carrying";
import { turnOf } from "../road/thing";

/** A stretcher to be drawn. */
export interface LitterShown extends Litter {
  readonly model: string;
  /** The model of a rope it is let down by, a metre long. */
  readonly rope: string;
  /** How high the ground is where it is. */
  readonly height: number;
}

/** Where a joint of somebody is, by its bone's name; null while they aren't drawn. */
type JointOf = (id: string, bone: string) => Vector3 | null;

/** The bones that hold the ends of its poles. */
const HANDS = [SOCKETS.rightHand, SOCKETS.leftHand] as const;
/** How high its poles are over its own feet, in metres: `pipeline/handling/bearers.py` and `pipeline/camp/sick.py` make the moves and the model for that. */
const POLES_HIGH = 0.3;

/** Where a rope is tied to a pole: so far from the stretcher's middle to either side and to either end, in metres. */
const TIED = { aside: 0.26, along: 1.1 } as const;
/** A rope no longer than this isn't drawn, in metres. */
const SHORTEST = 0.02;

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

/** Where the ropes are that a stretcher standing here is let down by, each from the end of a pole up to the hand on that side. */
export function ropesOf({ front, rear, roped }: LitterShown, stands: Matrix, jointOf: JointOf): readonly Matrix[] {
  if (roped <= 0) return [];
  return [[front, TIED.along], [rear, -TIED.along]].flatMap(([id, along]) => {
    const knots = [-TIED.aside, TIED.aside].map((aside) => spotIn(new Vector3(aside, POLES_HIGH, along as number), stands));
    return HANDS.flatMap((bone) => {
      const hand = jointOf(id as string, bone);
      const knot = hand && knots.toSorted((one, other) => Vector3.Distance(one, hand) - Vector3.Distance(other, hand))[0];
      return knot ? drawnTight(knot, Vector3.Lerp(knot, hand, roped)) : [];
    });
  });
}

/** Something a metre high, stretched from one place to another; nothing between places that are all but the same. */
function drawnTight(from: Vector3, to: Vector3): readonly Matrix[] {
  const long = Vector3.Distance(from, to);
  if (long < SHORTEST) return [];
  return [Matrix.Compose(new Vector3(1, long, 1), Quaternion.FromUnitVectors(Vector3.Up(), to.subtract(from).normalize()), from)];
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
