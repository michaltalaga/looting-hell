import { Matrix, Vector3, VertexBuffer } from "@babylonjs/core";
import type { Scene } from "@babylonjs/core";
import { SOCKET_BACK } from "../fighterFigure";
import type { BakedBody } from "./bakedBody";
import { bodyPointsOf } from "./bodyPoints";
import type { HeldModel } from "./heldModel";
import type { Triangle } from "./strap";
import { strapsRound } from "./strap";

/** The clip whose first moment a burden is fitted in. */
const FITTED_IN = "idle";
/** How high its underside is on whoever has it, as a share of how tall they are: over the elbows, so that arms swing free under it. */
const UNDERSIDE = 0.66;
/** How deep it presses into what they wear, in metres. */
const PRESSED_IN = 0.015;
/** What swings about, and so doesn't say how far out the back is. */
const ARMS = /^(upperarm|lowerarm|hand|thumb|index|middle|ring|pinky)_/;
/** What straps don't go round either. */
const ARMS_AND_HEAD = new RegExp(`${ARMS.source}|^(head|neck_01|socket_head)$`);
/** How high the straps cross on its front, as a share of how tall it is. */
const CROSSING = 0.42;
const FLOATS_PER_MATRIX = 16;
/** A model's corners are mirrored left to right against the board, as a glTF model's root does; its front, which is before it, is turned away from the back. */
const FRONT_BEHIND = Matrix.Scaling(1, 1, -1);

/** Something carried on a back: how it hangs at the bone, and the straps that hold it, made where it is. */
export interface Burden {
  readonly fit: Matrix;
  readonly straps: HeldModel;
}

/**
 * Lays a thing against a body's back, as far out as its clothes and whatever else hangs there reach, and straps it on; null
 * for a body with nothing to hang it at. `beside`: the corners of what else hangs there, in the bone's own axes.
 */
export function burdenOn(body: BakedBody, show: readonly string[], thing: HeldModel, beside: readonly Vector3[], scene: Scene): Burden | null {
  const sockets = body.sockets.get(SOCKET_BACK);
  const row = body.clips.get(FITTED_IN)?.start;
  if (!sockets || row === undefined) return null;
  const bone = Matrix.FromArray(sockets, row * FLOATS_PER_MATRIX);
  const held = body.rows.read(row);
  const flesh = (but: RegExp) => inThrees(bodyPointsOf(body, show, but).as(held));
  const size = boxOf(thing.corners);
  const [x, y] = [-(size.min.x + size.max.x) / 2, body.height * UNDERSIDE - size.min.y];
  const isBeforeIt = (spot: Vector3) => Math.abs(spot.x) <= (size.max.x - size.min.x) / 2 && spot.y >= y + size.min.y && spot.y <= y + size.max.y;
  const back = [...flesh(ARMS), ...beside.map((corner) => Vector3.TransformCoordinates(corner, bone))].filter(isBeforeIt).reduce((out, { z }) => Math.min(out, z), 0);
  const place = FRONT_BEHIND.multiply(Matrix.Translation(x, y, back + PRESSED_IN + size.min.z));
  const crossing = new Vector3(0, y + size.min.y + (size.max.y - size.min.y) * CROSSING, 0);
  return { fit: place.multiply(Matrix.Invert(bone)), straps: strapsRound(flesh(ARMS_AND_HEAD), facesOf(thing, place), crossing, { from: Matrix.Invert(place), scene }) };
}

/** All the faces of a thing, placed so. */
function facesOf({ meshes }: HeldModel, place: Matrix): readonly Triangle[] {
  return meshes.flatMap(({ mesh, local }) => {
    const there = local.multiply(place);
    const corners = inThrees([...(mesh.getVerticesData(VertexBuffer.PositionKind) ?? [])]).map((corner) => Vector3.TransformCoordinates(corner, there));
    const order = [...(mesh.getIndices() ?? [])].map((corner) => corners[corner] as Vector3);
    return Array.from({ length: Math.floor(order.length / 3) }, (_, face) => order.slice(face * 3, face * 3 + 3) as unknown as Triangle);
  });
}

/** The room a thing takes, by its two outermost corners. */
function boxOf(corners: readonly Vector3[]): { readonly min: Vector3; readonly max: Vector3 } {
  const [min, max] = [new Vector3(Infinity, Infinity, Infinity), new Vector3(-Infinity, -Infinity, -Infinity)];
  for (const corner of corners) {
    min.minimizeInPlace(corner);
    max.maximizeInPlace(corner);
  }
  return { min, max };
}

function inThrees(numbers: readonly number[]): readonly Vector3[] {
  return Array.from({ length: Math.floor(numbers.length / 3) }, (_, index) => Vector3.FromArray(numbers, index * 3));
}
