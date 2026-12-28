import { Matrix, Vector3, VertexBuffer } from "@babylonjs/core";
import type { Scene } from "@babylonjs/core";
import { SOCKET_BACK } from "../../fighterFigure";
import type { HeldModel } from "../heldModel";
import { boxOf, inThrees } from "./corners";
import type { StandingBody } from "./standing";
import { ARMS } from "./standing";
import type { Triangle } from "./strap";
import { strapsRound } from "./strap";

/** How high its underside is on whoever has it, as a share of how tall they are: over the elbows, so that arms swing free under it. */
const UNDERSIDE = 0.66;
/** How deep it presses into what they wear, in metres. */
const PRESSED_IN = 0.015;
/** What straps don't go round either. */
const ARMS_AND_HEAD = new RegExp(`${ARMS.source}|^(head|neck_01|socket_head)$`);
/** How high the straps cross on its front, as a share of how tall it is. */
const CROSSING = 0.42;
/** A model's corners are mirrored left to right against the board, as a glTF model's root does; its front, which is before it, is turned away from the back. */
const FRONT_BEHIND = Matrix.Scaling(1, 1, -1);

/** Something carried on a back: how it hangs at the bone, and the straps that hold it, made where it is. */
export interface Burden {
  readonly fit: Matrix;
  readonly straps: HeldModel;
}

/**
 * Lays a thing against a body's back, as far out as its clothes and whatever else hangs there reach, and straps it on; null
 * for a body with nothing to hang it at. `beside`: the corners of what else hangs there, on the body.
 */
export function burdenOn(body: StandingBody, thing: HeldModel, beside: readonly Vector3[], scene: Scene): Burden | null {
  const bone = body.bone(SOCKET_BACK);
  if (!bone) return null;
  const size = boxOf(thing.corners);
  const [x, y] = [-(size.min.x + size.max.x) / 2, body.height * UNDERSIDE - size.min.y];
  const isBeforeIt = (spot: Vector3) => Math.abs(spot.x) <= (size.max.x - size.min.x) / 2 && spot.y >= y + size.min.y && spot.y <= y + size.max.y;
  const back = [...body.flesh(ARMS), ...beside].filter(isBeforeIt).reduce((out, { z }) => Math.min(out, z), 0);
  const place = FRONT_BEHIND.multiply(Matrix.Translation(x, y, back + PRESSED_IN + size.min.z));
  const crossing = new Vector3(0, y + size.min.y + (size.max.y - size.min.y) * CROSSING, 0);
  return { fit: place.multiply(Matrix.Invert(bone)), straps: strapsRound(body.flesh(ARMS_AND_HEAD), facesOf(thing, place), crossing, { from: Matrix.Invert(place), scene }) };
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
