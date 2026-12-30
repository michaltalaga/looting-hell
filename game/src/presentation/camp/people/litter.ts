import { SOCKETS } from "../../../domain/model/look";
import { Matrix, spotIn } from "../../space/matrix";
import { Quaternion } from "../../space/quaternion";
import { Vector3 } from "../../space/vector3";
import type { Litter } from "../onFoot/stretcher";
import { LIES } from "../onFoot/stretcher";
import { turnOf } from "../road/thing";

/** A stretcher to be drawn. */
export interface LitterShown extends Litter {
  readonly model: string;
  /** The model of a rope it is let down by, a metre long. */
  readonly rope: string;
  /** How high the ground is where it is. */
  readonly height: number;
  /** How high it is where whoever fell off it on the way lies. */
  readonly fallenHeight?: number;
}

/** Where a joint of somebody is, by its bone's name; null while they aren't drawn. */
type JointOf = (id: string, bone: string) => Vector3 | null;
/** Somebody's right hand and their left one. */
type Hands = readonly [Vector3 | null, Vector3 | null];

/** The bones that hold the ends of its poles. */
const HANDS = [SOCKETS.rightHand, SOCKETS.leftHand] as const;
/** How high its poles are over its own feet, in metres: `pipeline/handling/bearers.py` and `pipeline/camp/sick.py` make the moves and the model for that. */
const POLES_HIGH = 0.3;

/** Where a rope is tied to a pole: so far from the stretcher's middle to either side and to either end, in metres. */
const TIED = { aside: 0.26, along: 1.1 } as const;
/** A rope no longer than this isn't drawn, in metres. */
const SHORTEST = 0.02;

/** Whoever is borne in arms lies this much under the middle of the hands that hold them, in metres. */
const PALMS_UNDER = 0.04;
/** Whoever lies on a stretcher is on their back, head first, and turns over round a line so high in the middle of their body, in metres. */
const HEAD_FIRST = Matrix.RotationY(Math.PI);
const HALF_A_BODY = 0.15;
/** Where they are, from the middle of the ground it stands on. */
export const ON_LITTER: Matrix = HEAD_FIRST.multiply(Matrix.Translation(0, LIES.high, -LIES.aside));

/** Where a stretcher is: between the four hands that hold it, on the ground once it is set down, and on its way from the one to the other as they let go. Null while its bearers aren't drawn. */
export function litterPlace(litter: LitterShown, jointOf: JointOf): Matrix | null {
  const { sunk, held, tips } = litter;
  const down = onGround(litter, 0, sunk);
  if (held <= 0) return turnedOver(tips?.turnedOver ?? 0, POLES_HIGH).multiply(down);
  const [front, rear] = [handsOf(litter.front, jointOf), handsOf(litter.rear, jointOf)];
  const [ahead, behind] = [between(front), between(rear)];
  if (!ahead || !behind) return null;
  const inHand = hungBetween(ahead, behind, tips ? acrossThem([rear, front]).scale(tips.leans) : Vector3.Zero());
  if (held >= 1) return inHand;
  return turnedOver(tips?.turnedOver ?? 0, POLES_HIGH).multiply(Matrix.DecomposeLerp(down, inHand, held));
}

/** Where whoever lies on a stretcher is, that is here: on it, or, once it is tipped, on their way off it to where they come to lie, or in the arms of those who lift them from there. */
export function riderPlace(litter: LitterShown, stands: Matrix, jointOf: JointOf): Matrix {
  if (!litter.tips) return ON_LITTER.multiply(stands);
  const { slid, loose, turnedOver: turned, aside, sunk, from, borne = 0 } = litter.tips.rider;
  const onIt = Matrix.Translation(-slid, LIES.high, -LIES.aside).multiply(stands);
  const lying = Matrix.Translation(0, 0, -LIES.aside).multiply(onGround({ at: from ?? litter.at, height: litter.fallenHeight ?? litter.height }, aside, sunk));
  const inArms = borne > 0 ? inTheirArms(handsOf(litter.front, jointOf), handsOf(litter.rear, jointOf)) : null;
  const there = Matrix.DecomposeLerp(onIt, lying, loose);
  return HEAD_FIRST.multiply(turnedOver(turned, HALF_A_BODY)).multiply(inArms ? Matrix.DecomposeLerp(there, inArms, borne) : there);
}

/** Over the middle of the four hands under them, the way from those of the one behind to those of the one in front. Null while those two aren't drawn. */
function inTheirArms(front: Hands, rear: Hands): Matrix | null {
  const [ahead, behind] = [between(front), between(rear)];
  return ahead && behind ? hungBetween(ahead, behind, Vector3.Zero(), PALMS_UNDER) : null;
}

/** The ground a stretcher is over, so far to its left and so deep. */
function onGround({ at, height }: Pick<LitterShown, "at" | "height">, aside: number, sunk: number): Matrix {
  return Matrix.Translation(-aside, 0, 0).multiply(Matrix.RotationY(turnOf(at.turn))).multiply(Matrix.Translation(at.x, height - sunk, at.z));
}

/** Rolled over to the left by so many degrees, round a line along the middle that lies so high. */
function turnedOver(degrees: number, high: number): Matrix {
  return Matrix.Translation(0, -high, 0).multiply(Matrix.RotationAxis(new Vector3(0, 0, 1), (degrees * Math.PI) / 180)).multiply(Matrix.Translation(0, high, 0));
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

const handsOf = (id: string, jointOf: JointOf): Hands => [jointOf(id, SOCKETS.rightHand), jointOf(id, SOCKETS.leftHand)];

/** What two hold, along the line between their hands, which are as far before its middle as they are behind it, and so high over its foot: level from side to side, or leaning as this way across it does. */
function hungBetween(front: Vector3, rear: Vector3, across: Vector3, high = POLES_HIGH): Matrix {
  const ahead = front.subtract(rear).normalize();
  const level = Vector3.Cross(Vector3.Up(), ahead).normalize();
  const along = level.add(across);
  const right = along.subtract(ahead.scale(Vector3.Dot(along, ahead))).normalize();
  const up = Vector3.Cross(ahead, right);
  return Matrix.Compose(Vector3.One(), Quaternion.RotationQuaternionFromAxis(right, up, ahead), Vector3.Center(front, rear).subtract(up.scale(high)));
}

/** From its left side to its right one as the hands on it are, those at its rear end first; far longer than a metre, so that nothing else counts beside it. Whoever has turned round to it has their right hand on its left side. */
function acrossThem(ends: readonly Hands[]): Vector3 {
  const across = ends.flatMap(([right, left]) => (right && left ? [right.subtract(left)] : []));
  return across.reduce((sum, one) => (Vector3.Dot(sum, one) < 0 ? sum.subtract(one) : sum.add(one)), Vector3.Zero()).normalize().scale(1e3);
}

function between([one, other]: readonly (Vector3 | null)[]): Vector3 | null {
  return one && other ? Vector3.Center(one, other) : null;
}
