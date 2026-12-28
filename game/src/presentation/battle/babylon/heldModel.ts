import type { AssetContainer, Mesh, TransformNode } from "@babylonjs/core";
import type { PartFit } from "../../../domain/model/look";
import { Matrix, spotIn } from "../../space/matrix";
import { Quaternion } from "../../space/quaternion";
import { Vector3 } from "../../space/vector3";
import type { HeldPart } from "../fighterFigure";
import type { Room } from "../room/room";
import { roomOf } from "../room/room";
import type { SharedMesh } from "./bakedBody";
import { sharedMesh } from "./bakedBody";
import { piecesOf } from "./modelPieces";
import { stringOf } from "./shots/bentLimbs";
import type { Bowstring } from "./shots/bowstring";

/** The fit of a part held as its model is. */
const AS_MADE: PartFit = { turn: { x: 0, y: 0, z: 0 }, offset: { x: 0, y: 0, z: 0 } };

/** A part's model, held at a bone. */
export interface HeldModel {
  /** Its meshes, each with its place inside the model (`local`) without the root's mirror. */
  readonly meshes: readonly (SharedMesh & { readonly local: Matrix })[];
  /** Every corner of its meshes, placed as `local` does. */
  readonly corners: readonly Vector3[];
  /** How long it is, in metres: parts are made upright. */
  readonly length: number;
  /** The string it shoots with; null for what has none. */
  readonly string: Bowstring | null;
}

/** A model's own copy, ready to be drawn many times over at bones; `dress` gives its meshes their materials. */
export function heldModelOf(container: AssetContainer, dress: (mesh: Mesh) => void): HeldModel {
  const copy = container.instantiateModelsToScene((name) => `held ${name}`, false, { doNotInstantiate: true });
  for (const group of copy.animationGroups) group.dispose();
  // The model's root keeps its mirror in each mesh's own matrix, as it would hanging from a bone.
  const meshes = piecesOf(copy.rootNodes[0] as TransformNode).map(({ mesh, ...piece }) => {
    asCopied(mesh);
    return { ...sharedMesh(mesh), ...piece };
  });
  const string = stringOf(meshes);
  for (const { mesh } of meshes) dress(mesh);
  const corners = meshes.flatMap((mesh) => mesh.corners);
  const top = corners.reduce((highest, { y }) => Math.max(highest, y), -Infinity);
  const bottom = corners.reduce((lowest, { y }) => Math.min(lowest, y), Infinity);
  return { meshes, corners, length: top - bottom, string };
}

/** Readies a mesh to be drawn as many copies at bones: itself it isn't seen. */
export function asCopied(mesh: Mesh): void {
  mesh.isVisible = false;
  mesh.alwaysSelectAsActiveMesh = true;
  mesh.isPickable = false;
}

/** A held part's size and fit as a matrix: grown, turned about the socket's axes, then moved along them. */
export function fitMatrix({ fit, grown }: HeldPart, length: number): Matrix {
  const { turn, offset } = fit ?? AS_MADE;
  const across = grown?.times ?? 1;
  // A part already longer than it may grow to keeps its length.
  const along = grown && across > 1 ? Math.min(across, Math.max(1, grown.longest / length)) : across;
  return Matrix.Compose(new Vector3(across, along, across), Quaternion.RotationYawPitchRoll(toRadians(turn.y), toRadians(turn.x), toRadians(turn.z)), new Vector3(offset.x, offset.y, offset.z));
}

/** The room a thing takes that stands or lies there. */
export const roomOfHeld = ({ corners }: Pick<HeldModel, "corners">, place: Matrix): Room => roomOf(corners.flatMap((corner) => spotIn(corner, place).asArray()));

const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
