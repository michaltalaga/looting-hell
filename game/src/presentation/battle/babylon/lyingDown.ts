import { Vector2, Vector3 } from "@babylonjs/core";
import type { AbstractMesh, Matrix, TransformNode } from "@babylonjs/core";
import { shareOf } from "../../../domain/shares";
import { BentBones, turnFrom } from "./bentBones";
import { cornersOf } from "./sinking";
import type { ThickJoint } from "./sinking";

const [HIPS, CHEST, NECK, HEAD] = ["pelvis", "spine_03", "neck_01", "head"];
/** The parts of the trunk and the head that rest on the ground, and which bone each goes along with: at this joint, from so far over it as the body stands to so far under it, and so far to either side, in metres. */
const LIES_ON = {
  hips: { goesWith: HIPS, at: HIPS, over: 0.08, under: 0.08, aside: 0.12 },
  shoulders: { goesWith: CHEST, at: NECK, over: -0.03, under: 0.2, aside: 0.14 },
  head: { goesWith: HEAD, at: HEAD, over: 0.16, under: -0.02, aside: 0.09 },
} as const;
/** Which bone is turned to bring down which joint, with what rests there, one after the other, from the hips out. A limb rests by how thick it is at the joint. A head and legs may be held up; a back that lies has nothing to hold it. */
const BROUGHT_DOWN = [
  { bone: "spine_01", joint: NECK, part: LIES_ON.shoulders, mayBeUp: false },
  { bone: NECK, joint: HEAD, part: LIES_ON.head, mayBeUp: true },
  { bone: "thigh_l", joint: "calf_l", part: null, mayBeUp: true },
  { bone: "calf_l", joint: "foot_l", part: null, mayBeUp: true },
  { bone: "thigh_r", joint: "calf_r", part: null, mayBeUp: true },
  { bone: "calf_r", joint: "foot_r", part: null, mayBeUp: true },
] as const;
/** The share of such a part that lies lower than it rests: folds, and what is worn on it, give way. */
const GIVES_WAY = 0.1;
/** Points on what rests lie no further apart than this, in metres. */
const CLOSE = 0.03;
/** A back that rises by this share of its length lies flat; one that rises by so much more doesn't lie. */
const FLAT = 0.3;
const NOT_FLAT = 0.6;
/** Hips this near to the ground rest on it; this far off they don't, in metres. */
const RESTS = 0.05;
const RESTS_NOT = 0.15;
/** What is no higher than this over what the hips rest on is let down to it; what is held as high as that, such as a bent knee or a raised head, stays up, in metres. */
const LET_DOWN = 0.14;
const HELD_UP = 0.24;
/** A bone turned to be steeper than this has no way left to be let down in: the share of its length it reaches over to the side. */
const LEVEL = 0.2;

/** What a body lies on: how high that is where the body is modelled, in metres, and how far it lies, from 0, not at all, to 1. */
export interface Rest {
  readonly high: number;
  readonly share: number;
}

/** How somebody rests who doesn't lie. */
export const ON_THEIR_FEET: Rest = { high: 0, share: 0 };

/** A joint, the bone turned to let it down, and how high what rests there is over the ground now, in metres. */
interface LetDown {
  readonly bone: TransformNode;
  readonly joint: TransformNode;
  readonly bent: BentBones;
  readonly underside: () => number;
  /** Whether it stays up where a move holds it up. */
  readonly mayBeUp: boolean;
}

/**
 * The function it gives lets a body that lies down rest on the ground with all of it, as it is held at that moment, and
 * says where its hips rest. Moves are made for one slim body: on another, thick hips would keep the back and the head up
 * in the air. It is measured on the model itself, so a new body, garment or move needs nothing said about it; a body
 * without such bones is left as it is.
 */
export function lyingDownOf(joints: readonly ThickJoint[], meshes: readonly AbstractMesh[]): () => Rest {
  const jointOf = (name: string) => joints.find((joint) => joint.name === name);
  const [hips, neck, head] = [HIPS, NECK, HEAD].map(jointOf);
  const hipsUnderside = undersideOf(LIES_ON.hips, jointOf, meshes);
  if (!hips || !neck || !head || !hipsUnderside) return () => ON_THEIR_FEET;
  const letDown = BROUGHT_DOWN.flatMap(({ bone, joint, part, mayBeUp }): readonly LetDown[] => {
    const [turned, brought] = [jointOf(bone)?.node, jointOf(joint)];
    const underside = part ? undersideOf(part, jointOf, meshes) : brought && (() => brought.node.getAbsolutePosition().y - brought.thick);
    return turned && brought && underside ? [{ bone: turned, joint: brought.node, bent: new BentBones(turned), underside, mayBeUp }] : [];
  });
  return () => {
    // The head was turned along with the back before the neck, so the last turn is taken back first.
    for (const { bent } of letDown.toReversed()) bent.letBack();
    const high = hipsUnderside();
    const back = neck.node.getAbsolutePosition().subtract(hips.node.getAbsolutePosition());
    const share = shareOf(Math.abs(back.y) / back.length(), NOT_FLAT, FLAT) * shareOf(high, RESTS_NOT, RESTS);
    if (share === 0) return ON_THEIR_FEET;
    const looks = head.node.getWorldMatrix().clone();
    for (const part of letDown) bringDown(part, { high, share }, { bone: head.node, world: looks });
    return { high, share };
  };
}

/** Turns a bone until the joint at its end rests on what the body lies on. If the head hangs from it, that goes on looking where it did. */
function bringDown({ bone, joint, underside, bent, mayBeUp }: LetDown, { high, share }: Rest, head: { readonly bone: TransformNode; readonly world: Matrix }): void {
  const over = underside() - high;
  const from = joint.getAbsolutePosition().subtract(bone.getAbsolutePosition());
  const [long, flat] = [from.length(), new Vector3(from.x, 0, from.z)];
  if (flat.length() < LEVEL * long) return;
  const steepest = Math.sqrt(1 - LEVEL ** 2) * long;
  const rises = Math.max(-steepest, Math.min(steepest, from.y - over * share * (mayBeUp ? shareOf(over, HELD_UP, LET_DOWN) : 1)));
  const to = flat.normalize().scaleInPlace(Math.sqrt(long ** 2 - rises ** 2));
  to.y = rises;
  bent.turn(bone, bone.getWorldMatrix().multiply(turnFrom(from, to)), worldOver(bone));
  bent.place();
  if (!head.bone.isDescendantOf(bone)) return;
  bent.turn(head.bone, head.world, worldOver(head.bone));
  bent.place();
}

const worldOver = (bone: TransformNode): Matrix => (bone.parent as TransformNode).getWorldMatrix();

/** A part of a body that rests on the ground, as it is given above. */
type Part = (typeof LIES_ON)[keyof typeof LIES_ON];

/** How high such a part is as the body is held, in metres; null for a body that has none. */
function undersideOf({ goesWith, at, over, under, aside }: Part, jointOf: (name: string) => ThickJoint | undefined, meshes: readonly AbstractMesh[]): (() => number) | null {
  const [bone, middle] = [jointOf(goesWith), jointOf(at)?.at];
  if (!bone || !middle) return null;
  const box: Box = [new Vector2(middle.x - aside, middle.y - under), new Vector2(middle.x + aside, middle.y + over)];
  const rests = meshes.flatMap((mesh) => pointsIn(box, mesh)).map((point) => Vector3.TransformCoordinates(point, bone.toJoint));
  if (rests.length === 0) return null;
  const heights = new Float64Array(rests.length);
  return () => {
    const held = bone.node.getWorldMatrix();
    for (const [index, point] of rests.entries()) heights[index] = Vector3.TransformCoordinatesToRef(point, held, SCRATCH).y;
    return heights.sort()[Math.floor(rests.length * GIVES_WAY)] as number;
  };
}

/** From its lowest corner to its highest one, however far to the front and the back. */
type Box = readonly [low: Vector2, high: Vector2];

/** Points all over what a mesh has in a box as it is modelled, no further apart than a few centimetres. */
function pointsIn(box: Box, mesh: AbstractMesh): readonly Vector3[] {
  const [placed, indices] = [cornersOf(mesh), mesh.getIndices() ?? []];
  const points: Vector3[] = [];
  for (let triangle = 0; triangle < indices.length; triangle += 3) {
    const [a, b, c] = [0, 1, 2].map((corner) => Vector3.FromArray(placed, (indices[triangle + corner] ?? 0) * 3)) as [Vector3, Vector3, Vector3];
    if (!reaches(box, a, b, c)) continue;
    const steps = Math.ceil(Math.max(Vector3.Distance(a, b), Vector3.Distance(b, c), Vector3.Distance(c, a)) / CLOSE);
    for (let along = 0; along <= steps; along += 1) {
      for (let across = 0; across <= steps - along; across += 1) {
        const point = a.add(b.subtract(a).scaleInPlace(along / steps)).addInPlace(c.subtract(a).scaleInPlace(across / steps));
        if (reaches(box, point)) points.push(point);
      }
    }
  }
  return points;
}

/** Whether something with these corners reaches into a box. */
function reaches([low, high]: Box, ...corners: readonly Vector3[]): boolean {
  return (["x", "y"] as const).every((axis) => corners.some((corner) => corner[axis] >= low[axis]) && corners.some((corner) => corner[axis] <= high[axis]));
}

const SCRATCH = new Vector3();
