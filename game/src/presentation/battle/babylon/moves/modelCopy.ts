import type { AnimationGroup, AssetContainer, Bone, Mesh, Skeleton } from "@babylonjs/core";
import { TransformNode } from "@babylonjs/core";
import { placeAnew } from "../placeAnew";

/** What a copy's parts and bones are named with in front of their names in the model. */
const COPIED = /^baked /;

/** A copy of a body's model of its own, to be moved or dressed: its parts, none of them seen, its bones, and the clips it has. */
export interface ModelCopy {
  readonly meshes: readonly Mesh[];
  readonly skeleton: Skeleton;
  /** All that has a place in it, each after what it hangs from. */
  readonly nodes: readonly TransformNode[];
  readonly clips: readonly AnimationGroup[];
  /** The first part of each of those that sit alike in the model: bones move all of those by the same matrices. */
  readonly sources: readonly Mesh[];
  /** Which of the `sources` a part sits like. */
  sourceOf(mesh: Mesh): number;
}

/** Copies a body's model, as it is modelled. `url` is what it is called where it has no bones. */
export function copyOf(url: string, container: AssetContainer): ModelCopy {
  const copy = container.instantiateModelsToScene((name) => `baked ${name}`, true, { doNotInstantiate: true });
  const root = copy.rootNodes[0] as TransformNode;
  const skeleton = copy.skeletons[0];
  if (!skeleton) throw new Error(`${url} has no skeleton`);
  for (const group of copy.animationGroups) group.stop();
  const meshes = root.getChildMeshes(false).filter((mesh) => mesh.getTotalVertices() > 0) as Mesh[];
  for (const mesh of meshes) mesh.isVisible = false;
  const nodes = [root, ...root.getDescendants(false)].filter((node): node is TransformNode => node instanceof TransformNode);
  placeAnew(nodes);
  const sitsLike = (mesh: Mesh) => meshes.find((other) => other.getWorldMatrix().equalsWithEpsilon(mesh.getWorldMatrix())) as Mesh;
  const sources = [...new Set(meshes.map(sitsLike))];
  return { meshes, skeleton, nodes, clips: copy.animationGroups, sources, sourceOf: (mesh) => sources.indexOf(sitsLike(mesh)) };
}

/** A clip's name, or a bone's, as the model has it. */
export const nameInModel = (copied: string): string => copied.replace(COPIED, "");

/** The bones that have a place of their own in a copy, with it. */
export const jointsOf = ({ skeleton }: ModelCopy): readonly { readonly bone: Bone; readonly node: TransformNode }[] =>
  skeleton.bones.flatMap((bone) => {
    const node = bone.getTransformNode();
    return node ? [{ bone, node }] : [];
  });
