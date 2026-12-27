import { Matrix, Quaternion, Vector3, VertexBuffer } from "@babylonjs/core";
import type { AssetContainer, Mesh, TransformNode } from "@babylonjs/core";
import type { PartFit } from "../../../domain/model/look";
import type { HeldPart } from "../fighterFigure";
import type { SharedMesh } from "./bakedBody";
import { partName, sharedMesh } from "./bakedBody";
import { Bowstring } from "./shots/bowstring";
import type { WeaponMesh } from "./shots/bowstring";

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
    mesh.isVisible = false;
    mesh.alwaysSelectAsActiveMesh = true;
    mesh.isPickable = false;
    dress(mesh);
    return { ...sharedMesh(mesh), ...piece };
  });
  const corners = meshes.flatMap((mesh) => mesh.corners);
  const top = corners.reduce((highest, { y }) => Math.max(highest, y), -Infinity);
  const bottom = corners.reduce((lowest, { y }) => Math.min(lowest, y), Infinity);
  return { meshes, corners, length: top - bottom, string: Bowstring.of(meshes) };
}

/** The meshes of a model under its root, each with its name, its place there without the root's mirror, and its corners so placed. */
export function piecesOf(root: TransformNode): readonly (WeaponMesh & { readonly mesh: Mesh })[] {
  const rootInverse = Matrix.Invert(root.computeWorldMatrix(true));
  return (root.getChildMeshes(false) as Mesh[]).filter((mesh) => mesh.getTotalVertices() > 0).map((mesh) => {
    const local = mesh.computeWorldMatrix(true).multiply(rootInverse);
    return { mesh, name: partName(mesh), local, corners: cornersOf(mesh, local) };
  });
}

/** A held part's size and fit as a matrix: grown, turned about the socket's axes, then moved along them. */
export function fitMatrix({ fit, grown }: HeldPart, length: number): Matrix {
  const { turn, offset } = fit ?? AS_MADE;
  const across = grown?.times ?? 1;
  // A part already longer than it may grow to keeps its length.
  const along = grown && across > 1 ? Math.min(across, Math.max(1, grown.longest / length)) : across;
  return Matrix.Compose(new Vector3(across, along, across), Quaternion.FromEulerAngles(toRadians(turn.x), toRadians(turn.y), toRadians(turn.z)), new Vector3(offset.x, offset.y, offset.z));
}

function cornersOf(mesh: Mesh, place: Matrix): Vector3[] {
  const places = mesh.getVerticesData(VertexBuffer.PositionKind) ?? [];
  return Array.from({ length: places.length / 3 }, (_, index) => Vector3.TransformCoordinates(Vector3.FromArray(places, index * 3), place));
}

const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
