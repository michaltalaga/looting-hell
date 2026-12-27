import { Quaternion, Vector3 } from "@babylonjs/core";
import type { AbstractMesh, InstantiatedEntries, Node, TransformNode } from "@babylonjs/core";

/** Every mesh of these models with something to draw, once each: parts held at bones are inside their body's root too. */
export function meshesOf(models: readonly InstantiatedEntries[]): AbstractMesh[] {
  return [...new Set(models.flatMap(({ rootNodes }) => rootNodes.flatMap((root) => root.getChildMeshes(false))))].filter((mesh) => mesh.getTotalVertices() > 0);
}

/** The box round all the meshes of these nodes that aren't left out of the picture, or round those of them `counted`. */
export function boundsOf(roots: readonly Node[], counted: (mesh: AbstractMesh) => boolean = () => true): { readonly min: Vector3; readonly max: Vector3 } {
  const min = new Vector3(Infinity, Infinity, Infinity);
  const max = new Vector3(-Infinity, -Infinity, -Infinity);
  for (const root of roots) {
    const bounds = root.getHierarchyBoundingVectors(true, (mesh) => mesh.isEnabled(false) && counted(mesh));
    min.minimizeInPlace(bounds.min);
    max.maximizeInPlace(bounds.max);
  }
  return { min, max };
}

export function nodesByName(model: InstantiatedEntries): Map<string, Node> {
  return new Map(model.rootNodes.flatMap((root) => [root, ...root.getDescendants(false)]).map((node) => [node.name, node]));
}

/** Puts a model inside another's node, where it is as modelled: its root turns glTF's axes into the stage's, which the other's root already does. */
export function putInside(root: TransformNode, holder: TransformNode): void {
  root.parent = holder;
  root.position = Vector3.Zero();
  root.rotationQuaternion = Quaternion.Identity();
  root.scaling = Vector3.One();
}

/** What a node says under this name in its glTF extras. */
export function extraOf(node: TransformNode, name: string): unknown {
  return (node.metadata as { gltf?: { extras?: Record<string, unknown> } } | null)?.gltf?.extras?.[name];
}
