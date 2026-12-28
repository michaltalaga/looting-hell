import type { Scene } from "@babylonjs/core";
import { VertexBuffer } from "@babylonjs/core";
import { Matrix, spotIn } from "../../../space/matrix";
import type { Vector3 } from "../../../space/vector3";
import { SOCKET_BACK } from "../../fighterFigure";
import type { HeldModel } from "../heldModel";
import { boxOf, inThrees } from "./corners";
import { HARNESSES } from "./harness";
import type { StandingBody } from "./standing";
import { ARMS } from "./standing";
import type { Triangle } from "./strap";
import { strapsRound } from "./strap";

/** What straps don't go round either. */
const ARMS_AND_HEAD = new RegExp(`${ARMS.source}|^(head|neck_01|socket_head)$`);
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
export function burdenOn(body: StandingBody, thing: HeldModel, how: keyof typeof HARNESSES, beside: readonly Vector3[], scene: Scene): Burden | null {
  const bone = body.bone(SOCKET_BACK);
  if (!bone) return null;
  const harness = HARNESSES[how];
  const size = boxOf(thing.corners);
  const [x, y] = [-(size.min.x + size.max.x) / 2, body.height * harness.underside - size.min.y];
  const isBeforeIt = (spot: Vector3) => Math.abs(spot.x) <= (size.max.x - size.min.x) / 2 && spot.y >= y + size.min.y && spot.y <= y + size.max.y;
  const back = [...body.flesh(ARMS), ...beside].filter(isBeforeIt).reduce((out, { z }) => Math.min(out, z), 0);
  const place = FRONT_BEHIND.multiply(Matrix.Translation(x, y, back + harness.pressedIn + size.min.z));
  const box = boxOf(thing.corners.map((corner) => spotIn(corner, place)));
  const { flesh, thing: held, ways } = harness.strap({ height: body.height, flesh: body.flesh(ARMS_AND_HEAD), faces: facesOf(thing, place), box });
  return { fit: place.multiply(Matrix.Invert(bone)), straps: strapsRound(flesh, held, ways, { from: Matrix.Invert(place), scene }) };
}

/** All the faces of a thing, placed so. */
function facesOf({ meshes }: HeldModel, place: Matrix): readonly Triangle[] {
  return meshes.flatMap(({ mesh, local }) => {
    const there = local.multiply(place);
    const corners = inThrees([...(mesh.getVerticesData(VertexBuffer.PositionKind) ?? [])]).map((corner) => spotIn(corner, there));
    const order = [...(mesh.getIndices() ?? [])].map((corner) => corners[corner] as Vector3);
    return Array.from({ length: Math.floor(order.length / 3) }, (_, face) => order.slice(face * 3, face * 3 + 3) as unknown as Triangle);
  });
}
