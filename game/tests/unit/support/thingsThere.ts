import type { AbstractMesh, Node, Scene } from "@babylonjs/core";
import { BabylonThings } from "../../../src/presentation/battle/babylon/babylonThings";
import type { ReadModel } from "../../../src/presentation/battle/babylon/modelLibrary";
import { ModelLibrary } from "../../../src/presentation/battle/babylon/modelLibrary";

/** What each thing in a scene is drawn of, by the name it was stood there under. */
export type ThingsThere = ReadonlyMap<string, readonly AbstractMesh[]>;

/** These meshes by the names of the things they are of; what has no shape is left out. */
export function thingsIn(meshes: readonly AbstractMesh[]): ThingsThere {
  return Map.groupBy(meshes.filter((mesh) => mesh.getTotalVertices() > 0), nameOfThing);
}

function nameOfThing(mesh: AbstractMesh): string {
  let node: Node = mesh;
  while (node.parent) node = node.parent;
  return node.name;
}

/** Stands things in a scene, drawn as their models are. */
export const bareThings = (scene: Scene, read: ReadModel): BabylonThings => new BabylonThings(scene, new ModelLibrary(scene, read), { still: () => undefined, paper: () => undefined });
