import { Mesh, TransformNode } from "@babylonjs/core";
import type { AssetContainer } from "@babylonjs/core";
import type { BakedBody } from "../effectsCrowd.ts";
import { bindPoseOf, boneNamesOf, boneParentsOf } from "../skeletonFacts.ts";

/** Rows of the pose texture per second of animation. */
export const BAKE_FPS = 30;
/** Frames per second of glTF animations in Babylon. */
const GLTF_FPS = 60;
const FLOATS_PER_MATRIX = 16;

/** Which rows of the baked texture hold one clip, both ends included. */
export interface ClipRows {
  readonly start: number;
  readonly end: number;
}

/** A body model with every clip baked, row by row, into skin matrices. */
export interface BakedModel {
  readonly body: BakedBody;
  readonly clips: ReadonlyMap<string, ClipRows>;
}

/** Plays each clip of a loaded body model frame by frame and keeps its skin matrices. The model's meshes stay in the scene. */
export function bakeBody(id: string, container: AssetContainer): BakedModel {
  container.addAllToScene();
  const root = container.rootNodes[0]!;
  const skeleton = container.skeletons[0]!;
  const parts = root.getChildMeshes(false).filter((mesh): mesh is Mesh => mesh instanceof Mesh && mesh.getTotalVertices() > 0);
  const nodes = [root, ...root.getDescendants(false)].filter((node): node is TransformNode => node instanceof TransformNode);
  const clips = new Map<string, ClipRows>();
  let rowCount = 0;
  for (const group of container.animationGroups) {
    group.stop();
    const rows = Math.floor(((group.to - group.from) / GLTF_FPS) * BAKE_FPS) + 1;
    clips.set(group.name, { start: rowCount, end: rowCount + rows - 1 });
    rowCount += rows;
  }
  const floatsPerRow = (skeleton.bones.length + 1) * FLOATS_PER_MATRIX;
  const rows = new Float32Array(floatsPerRow * rowCount);
  const reference = parts[0]!;
  let bindPose: Float32Array | undefined;
  for (const group of container.animationGroups) {
    const clip = clips.get(group.name)!;
    group.start(false);
    group.pause();
    for (let row = clip.start; row <= clip.end; row++) {
      group.goToFrame(Math.min(group.from + ((row - clip.start) * GLTF_FPS) / BAKE_FPS, group.to));
      for (const node of nodes) node.computeWorldMatrix(true);
      skeleton.prepare(true);
      const skin = skeleton.getTransformMatrices(reference);
      rows.set(skin, row * floatsPerRow);
      bindPose ??= bindPoseOf(skeleton, reference, skin);
    }
    group.stop();
  }
  for (const group of container.animationGroups) group.dispose();
  return {
    body: {
      id,
      parts,
      boneNames: boneNamesOf(skeleton),
      boneParents: boneParentsOf(skeleton),
      rows,
      floatsPerRow,
      bindPose: bindPose ?? new Float32Array(skeleton.bones.length * FLOATS_PER_MATRIX),
      meshWorld: reference.computeWorldMatrix(true).clone(),
    },
    clips,
  };
}
