import type { FighterPose } from "../../battle/crowd/fighterCrowd";
import type { HeldPart } from "../../battle/fighterFigure";
import type { Body } from "../../figures/body";
import { bodyPointsOf } from "../../figures/bodyPoints";
import { inThrees } from "../../space/box";
import { Matrix, spotIn } from "../../space/matrix";
import { Vector3 } from "../../space/vector3";

const FLOATS_PER_PLACE = 3;
/** How far a body reaches past its joints, in metres: its flesh, clothes and hair. */
const FLESH = 0.16;
/** How far over the joint that a head turns on there is nothing left of it, hat and all, in metres. */
const CROWN = 0.34;
/** How far over the ground the spot of shadow under a fighter lies, and how far past the body it reaches in all on either way, in metres. */
const SHADOW = { lift: 0.05, past: 0.5 } as const;

/** A thing somebody holds, or has laid down before them, and where it is. */
export interface HeldThing {
  readonly part: HeldPart;
  readonly at: Matrix;
}

/** How someone in the camp, by their id, holds their body now, and what they hold. */
export type CampPose = Pick<FighterPose, "figure" | "body" | "row" | "placement"> & { readonly id: string; readonly held: readonly HeldThing[] };

/** A body and the row of it that is shown. */
export type Shown = Pick<CampPose, "body" | "row">;

/** A body as it is shown now, and where. */
export type Placed = Pick<CampPose, "body" | "row" | "placement">;

/** Where a joint of a body is, by its bone's name; null for a bone it hasn't. */
export function jointAt({ body, row, placement }: Placed, bone: string): Vector3 | null {
  const joint = jointsOf(body).get(bone);
  return joint ? spotIn(Vector3.FromArray(joint, row * FLOATS_PER_PLACE), placement) : null;
}

/** How high a body reaches as it is drawn now, in metres. */
export const topOf = ({ body, figure, row, placement }: Pick<CampPose, "body" | "figure" | "row" | "placement">): number => inThrees(bodyPointsOf(body, figure.show).as(body.rows.read(row))).reduce((top, point) => Math.max(top, spotIn(point, placement).y), -Infinity);

/** The line through the middle of a body, the way it is longest as it is held now, from end to end. */
export function lineThrough({ body, row, placement }: Placed): readonly [Vector3, Vector3] {
  const reach = reachOf(body, row);
  const longest = Math.max(...reach.map(({ long }) => long));
  const end = (way: number) => spotIn(Vector3.FromArray(reach.map(({ middle, long }) => middle + (long === longest ? (way * long) / 2 : 0))), placement);
  return [end(-1), end(1)];
}

/** The corners of the room a body takes as it is held now. */
export function cornersRound({ body, row, placement }: Placed): readonly Vector3[] {
  const [across, up, along] = reachOf(body, row).map(({ middle, long }) => [middle - long / 2 - FLESH, middle + long / 2 + FLESH] as const) as [Ends, Ends, Ends];
  return across.flatMap((x) => up.flatMap((y) => along.map((z) => spotIn(new Vector3(x, y, z), placement))));
}

/** Right over a body's head, hat and all; over the highest of it where nothing of it is called a head. */
export function crownAt(placed: Placed): Vector3 {
  const head = jointAt(placed, "head");
  if (head) return head.add(new Vector3(0, CROWN, 0));
  const corners = cornersRound(placed);
  const { x, z } = Vector3.Middle(corners);
  return new Vector3(x, Math.max(...corners.map(({ y }) => y)), z);
}

/** Lays a spot of shadow this wide under a body: as it is under somebody standing, drawn out along somebody lying. */
export function spotUnder({ body, row, placement }: Placed, wide: number): Matrix {
  const [across, , along] = reachOf(body, row);
  const larger = ({ long }: Reach) => Math.max(1, (long + SHADOW.past) / wide);
  return Matrix.Scaling(larger(across), 1, larger(along)).multiply(Matrix.Translation(across.middle, SHADOW.lift, along.middle)).multiply(placement);
}

/** How far a body's joints reach one way: where the middle of that is, and how long it is, in metres. */
interface Reach {
  readonly middle: number;
  readonly long: number;
}

/** Where something begins and ends along an axis. */
type Ends = readonly [from: number, to: number];

/** How far a body reaches along each axis as it is held in this row. */
function reachOf({ joints }: Body, row: number): readonly [x: Reach, y: Reach, z: Reach] {
  const along = (axis: number): Reach => {
    const places = joints.map((joint) => joint[row * FLOATS_PER_PLACE + axis] ?? 0);
    const [least, most] = [Math.min(...places), Math.max(...places)];
    return { middle: (least + most) / 2, long: most - least };
  };
  return [along(0), along(1), along(2)];
}

const joints = new WeakMap<Body, ReadonlyMap<string, Float32Array>>();

/** A body's joints, by their bones' names. */
function jointsOf(body: Body): ReadonlyMap<string, Float32Array> {
  const found = joints.get(body) ?? new Map(body.jointNames.map((name, index) => [name, body.joints[index] as Float32Array]));
  joints.set(body, found);
  return found;
}
