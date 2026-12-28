import type { AbstractMesh } from "@babylonjs/core";
import { spotIn } from "../../space/matrix";
import { Vector3 } from "../../space/vector3";

/** How large a thing may be where it is to stand, in metres. */
export interface Fit {
  readonly wide: number;
  readonly tall: number;
  readonly deep: number;
}

/** A place in a model where a thing may stand: the middle of the floor there, in the world, and how large a thing it takes. */
export interface Stand extends Fit {
  readonly at: Vector3;
}

/** A place of the note a model has on them (`pipeline/camp/stands.py`): the middle of its floor on the model's axes, then how wide, tall and deep a thing may be. */
type Line = readonly [x: number, y: number, z: number, wide: number, tall: number, deep: number];

const noteOf = (mesh: AbstractMesh): readonly Line[] => (mesh.metadata as { gltf?: { extras?: { stands?: readonly Line[] } } } | null)?.gltf?.extras?.stands ?? [];

/** The places for things in a model as it stands, in the order they are filled; none in one that says of none. */
export function standsIn(meshes: readonly AbstractMesh[]): readonly Stand[] {
  return meshes.flatMap((mesh) => noteOf(mesh).map(([x, y, z, wide, tall, deep]) => ({ at: spotIn(new Vector3(x, y, z), mesh.getWorldMatrix()), wide, tall, deep })));
}
