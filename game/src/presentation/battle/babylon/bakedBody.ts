import { AnimationGroup, BakedVertexAnimationManager, Color3, Constants, Matrix, PBRMaterial, RawTexture, StandardMaterial, Texture, TransformNode } from "@babylonjs/core";
import type { AssetContainer, Mesh, Node, Scene, Skeleton } from "@babylonjs/core";

/** Rows of the animation texture per second of animation. */
export const BAKE_FPS = 30;
/** The shader divides by how many rows a clip has after its first, so a pose held still has its one row twice. */
const FEWEST_ROWS = 2;
/** Frames per second of glTF animations in Babylon. */
const GLTF_FPS = 60;
/** Meshes whose colour never changes from fighter to fighter. */
export const UNTINTED = new Set(["eyes"]);
/** A part's simple copy is named after it with this in front. */
export const FAR_PREFIX = "far-";

/** Where a clip's frames are in the animation texture: its first and last row. */
export interface ClipRows {
  readonly start: number;
  readonly end: number;
}

/** One mesh shared by many fighters, each a thin instance with its own data. */
export interface SharedMesh {
  readonly mesh: Mesh;
  /** Where the mesh sits in its model; it keeps glTF's mirror, which instances can't carry. */
  readonly world: Matrix;
  readonly worldInverse: Matrix;
}

export interface BodyPart extends SharedMesh {
  readonly name: string;
  readonly manager: BakedVertexAnimationManager;
  /** Its baked bone matrices, `floatsPerRow` floats a row, as its animation texture holds them; parts placed alike share them. */
  readonly rows: Float32Array;
  /** Its simple copy, with far fewer triangles, for fighters too far off to show the difference; null where the model has none. */
  readonly far: BodyPart | null;
}

/** A body's model with every clip baked into a texture per mesh: the graphics card plays it back. */
export interface BakedBody {
  readonly url: string;
  /** Its parts as drawn near the camera, each with its simple copy. */
  readonly parts: readonly BodyPart[];
  readonly clips: ReadonlyMap<string, ClipRows>;
  /** Each socket bone's place in the model, row by row. */
  readonly sockets: ReadonlyMap<string, Float32Array>;
  readonly boneCount: number;
  /** Floats in one row of a part's baked bone matrices: a matrix per bone and one more. */
  readonly floatsPerRow: number;
  /** The skeleton the parts were baked from, for effects that need its bones. */
  readonly skeleton: Skeleton;
}

/** Clips of another model with the same bones, for a body that lacks them. What they don't move stays as the body's own clip `after` starts, such as fingers closed round what it holds. */
export interface LentClips {
  readonly groups: readonly AnimationGroup[];
  readonly after: string;
}

/** A mesh's name as the model gave it: glTF splits a mesh of several materials into primitives. */
export function partName(mesh: { readonly name: string }): string {
  return mesh.name.replace(/^.*? /, "").split("_primitive")[0]?.split(".")[0] ?? mesh.name;
}

export function sharedMesh(mesh: Mesh): SharedMesh {
  const world = mesh.computeWorldMatrix(true).clone();
  return { mesh, world, worldInverse: Matrix.Invert(world) };
}

/**
 * Plays the clips asked for of a body's model, frame by frame, recording the bone matrices and each
 * socket's place. Meshes that sit alike in the model share one recording and one texture.
 */
export function bakeBody(url: string, container: AssetContainer, scene: Scene, wanted: ReadonlySet<string>, lent: LentClips | null = null): BakedBody {
  const copy = container.instantiateModelsToScene((name) => `baked ${name}`, true, { doNotInstantiate: true });
  const root = copy.rootNodes[0] as TransformNode;
  const skeleton = copy.skeletons[0];
  if (!skeleton) throw new Error(`${url} has no skeleton`);
  const meshes = root.getChildMeshes(false).filter((mesh) => mesh.getTotalVertices() > 0) as Mesh[];
  const nodes = [root, ...root.getDescendants(false)].filter((node): node is TransformNode => node instanceof TransformNode);
  for (const node of nodes) node.computeWorldMatrix(true);
  // Each mesh's recording comes from the first mesh placed as it is: bone matrices depend only on that.
  const sourceOf = meshes.map((mesh, index) => meshes.findIndex((other, at) => at <= index && other.getWorldMatrix().equalsWithEpsilon(mesh.getWorldMatrix())));
  const sources = [...new Set(sourceOf)];
  const socketNodes = new Map(skeleton.bones.filter((bone) => bone.name.startsWith("socket_")).map((bone) => [bone.name, bone.getTransformNode() as TransformNode]));
  const borrowed = lent ? borrowedClips(lent.groups.filter((group) => wanted.has(group.name)), nodes, scene) : [];
  const groups = [...copy.animationGroups.filter((group) => wanted.has(clipName(group.name))), ...borrowed];
  const clips = new Map<string, ClipRows>();
  let rowCount = 0;
  for (const group of groups) {
    const rows = Math.max(FEWEST_ROWS, Math.floor(((group.to - group.from) / GLTF_FPS) * BAKE_FPS) + 1);
    clips.set(clipName(group.name), { start: rowCount, end: rowCount + rows - 1 });
    rowCount += rows;
  }
  for (const group of copy.animationGroups) group.stop();
  rowCount = Math.max(rowCount, 1);
  const floatsPerRow = (skeleton.bones.length + 1) * 16;
  const boneData = new Map(sources.map((source) => [source, new Float32Array(floatsPerRow * rowCount)]));
  const sockets = new Map([...socketNodes.keys()].map((name) => [name, new Float32Array(16 * rowCount)]));
  const record = (row: number) => {
    for (const node of nodes) node.computeWorldMatrix(true);
    skeleton.prepare(true);
    for (const [source, data] of boneData) data.set(skeleton.getTransformMatrices(meshes[source] as Mesh), row * floatsPerRow);
    for (const [name, node] of socketNodes) node.getWorldMatrix().copyToArray(sockets.get(name) as Float32Array, row * 16);
  };
  if (groups.length === 0) record(0);
  const before = lent && copy.animationGroups.find((group) => clipName(group.name) === lent.after);
  if (before) {
    before.start(false);
    before.pause();
    before.goToFrame(before.from);
    before.stop();
  }
  for (const group of groups) {
    const rows = clips.get(clipName(group.name)) as ClipRows;
    group.start(false);
    group.pause();
    for (let row = rows.start; row <= rows.end; row += 1) {
      group.goToFrame(Math.min(group.from + ((row - rows.start) * GLTF_FPS) / BAKE_FPS, group.to));
      record(row);
    }
    group.stop();
  }
  for (const group of [...copy.animationGroups, ...borrowed]) group.dispose();
  const managers = new Map(sources.map((source) => {
    const manager = new BakedVertexAnimationManager(scene);
    manager.texture = RawTexture.CreateRGBATexture(boneData.get(source) as Float32Array, floatsPerRow / 4, rowCount, scene, false, false, Texture.NEAREST_NEAREST, Constants.TEXTURETYPE_FLOAT);
    return [source, manager];
  }));
  const every = meshes.map((mesh, index): BodyPart => {
    const source = sourceOf[index] as number;
    const manager = managers.get(source) as BakedVertexAnimationManager;
    mesh.bakedVertexAnimationManager = manager;
    mesh.isVisible = false;
    mesh.alwaysSelectAsActiveMesh = true;
    mesh.receiveShadows = true;
    mesh.isPickable = false;
    const name = partName(mesh);
    // Each fighter's colour multiplies the material's, so tinted meshes start from white; a simple copy shares its part's material.
    if (!UNTINTED.has(nearName(name))) whiten(mesh);
    return { ...sharedMesh(mesh), name, manager, rows: boneData.get(source) as Float32Array, far: null };
  });
  const byName = new Map(every.map((part) => [part.name, part]));
  const parts = every.filter((part) => !part.name.startsWith(FAR_PREFIX)).map((part) => ({ ...part, far: byName.get(FAR_PREFIX + part.name) ?? null }));
  return { url, parts, clips, sockets, boneCount: skeleton.bones.length, floatsPerRow, skeleton };
}

/** The name of the part a mesh shows: a simple copy's is its part's. */
function nearName(name: string): string {
  return name.startsWith(FAR_PREFIX) ? name.slice(FAR_PREFIX.length) : name;
}

/** Another model's clips, played on this copy's bones, found by their names. */
function borrowedClips(groups: readonly AnimationGroup[], nodes: readonly TransformNode[], scene: Scene): readonly AnimationGroup[] {
  const bones = new Map(nodes.map((node) => [clipName(node.name), node]));
  return groups.map((group) => {
    const own = new AnimationGroup(group.name, scene);
    for (const { animation, target } of group.targetedAnimations) {
      const bone = bones.get((target as Node).name);
      if (bone) own.addTargetedAnimation(animation, bone);
    }
    return own;
  });
}

/** A clip's name, or a bone's, without the prefix its copy was given. */
function clipName(copied: string): string {
  return copied.replace(/^baked /, "");
}

function whiten(mesh: Mesh): void {
  const material = mesh.material;
  if (material instanceof PBRMaterial) material.albedoColor = Color3.White();
  if (material instanceof StandardMaterial) material.diffuseColor = Color3.White();
}

/** The animation setting that keeps a body still in this one row: the shader counts a clip's rows from its second one on, so the clip is this row and the one before. */
export function stillAt(row: number): readonly [number, number, number, number] {
  return [row - 1, row, 0, BAKE_FPS];
}

/** The row of the animation texture the shader shows at this time, worked out as the shader does. */
export function shownRow(time: number, clip: ClipRows, offset: number): number {
  const total = clip.end - clip.start + 1;
  const loops = (time * BAKE_FPS) / total;
  const correction = loops < 1 || total === 1 ? 0 : 1;
  const count = total - correction;
  const frame = ((((loops - Math.floor(loops)) * count + offset) % count) + count) % count;
  return Math.floor(frame) + clip.start + correction;
}

/** The offset that makes a clip show its first row at this time. */
export function offsetToStart(time: number, clip: ClipRows): number {
  const total = clip.end - clip.start + 1;
  const loops = (time * BAKE_FPS) / total;
  const count = total - (loops < 1 || total === 1 ? 0 : 1);
  return -(loops - Math.floor(loops)) * count;
}
