import { AnimationGroup, BakedVertexAnimationManager, Color3, Constants, Matrix, PBRMaterial, RawTexture, StandardMaterial, Texture, TransformNode, Vector3 } from "@babylonjs/core";
import type { AssetContainer, Mesh, Node, Scene, Skeleton } from "@babylonjs/core";
import { Grip } from "./arms/grip";
import type { Steps } from "./bitByBit";
import { BodyRows } from "./bodyRows";
import { fittingOf } from "./fitting";
import { placeAnew } from "./placeAnew";
import { PUT_AWAY } from "./weaponReach";

/** Rows of the animation texture per second of animation, for a clip not asked for finer. */
export const BAKE_FPS = 30;
/** The shader divides by how many rows a clip has after its first, so a pose held still has its one row twice. */
const FEWEST_ROWS = 2;
/** The shader's own clock stands at this many seconds, past its first round of any one row: which row is shown is worked out here, for each body drawn. */
const SHADER_CLOCK = 1;
/** Frames per second of glTF animations in Babylon. */
const GLTF_FPS = 60;
/** Meshes whose colour never changes from fighter to fighter. */
export const UNTINTED = new Set(["eyes"]);
/** A part's simple copy is named after it with this in front. */
export const FAR_PREFIX = "far-";

/** Where a clip's frames are in the animation texture: its first and last row, and how many it plays a second. */
export interface ClipRows {
  readonly start: number;
  readonly end: number;
  readonly rate: number;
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
  /** Where each joint is in the model, row by row: three numbers a row. */
  readonly joints: readonly Float32Array[];
  /** How high its highest mesh reaches as modelled, standing, in metres. */
  readonly height: number;
  /** The skeleton the parts were baked from, for what is drawn at its bones. */
  readonly skeleton: Skeleton;
  /** Everything recorded of a row at once, to be read, and written into the spare ones. */
  readonly rows: BodyRows;
}

/** Clips of another model with the same bones, for a body that lacks them. What they don't move stays as the body's own clip `after` starts, such as fingers closed round what it holds, and what it holds in them. */
export interface LentClips {
  readonly groups: readonly AnimationGroup[];
  readonly after: string;
}

/** What a bake may be told besides which clips it takes. */
export interface BakeOptions {
  readonly lent?: LentClips | null;
  /** Rows a second for the clips that need more than `BAKE_FPS`. */
  readonly rates?: ReadonlyMap<string, number>;
  /** The meshes of the model that don't say how thick the body is, such as a peg in place of a leg it still has. */
  readonly leftOut?: ReadonlySet<string>;
  /** How many rows to leave free after the clips, for poses worked out while the game runs, such as one between two clips. */
  readonly spare?: number;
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
 * socket's place, lying down with all of it where it lies, its arms held clear of the body, and all raised wherever it would be in the ground. Meshes that sit alike in the model share one
 * recording and one texture. It may be left for later after every row: the body isn't seen before it is done.
 */
export function* bakeBody(url: string, container: AssetContainer, scene: Scene, wanted: ReadonlySet<string>, { lent = null, rates = new Map(), leftOut = new Set(), spare = 0 }: BakeOptions = {}): Steps<BakedBody> {
  const copy = container.instantiateModelsToScene((name) => `baked ${name}`, true, { doNotInstantiate: true });
  const root = copy.rootNodes[0] as TransformNode;
  const skeleton = copy.skeletons[0];
  if (!skeleton) throw new Error(`${url} has no skeleton`);
  const meshes = root.getChildMeshes(false).filter((mesh) => mesh.getTotalVertices() > 0) as Mesh[];
  for (const mesh of meshes) mesh.isVisible = false;
  const nodes = [root, ...root.getDescendants(false)].filter((node): node is TransformNode => node instanceof TransformNode);
  placeAnew(nodes);
  const height = Math.max(0, ...meshes.map((mesh) => mesh.getBoundingInfo().boundingBox.maximumWorld.y));
  // Each mesh's recording comes from the first mesh placed as it is: bone matrices depend only on that.
  const sourceOf = meshes.map((mesh, index) => meshes.findIndex((other, at) => at <= index && other.getWorldMatrix().equalsWithEpsilon(mesh.getWorldMatrix())));
  const sources = [...new Set(sourceOf)];
  const socketNodes = new Map(skeleton.bones.filter((bone) => bone.name.startsWith("socket_")).map((bone) => [bone.name, bone.getTransformNode() as TransformNode]));
  const jointNodes = skeleton.bones.map((bone) => bone.getTransformNode()).filter((node) => node !== null);
  const borrowed = lent ? borrowedClips(lent.groups.filter((group) => wanted.has(group.name)), nodes, scene) : [];
  const groups = [...copy.animationGroups.filter((group) => wanted.has(clipName(group.name))), ...borrowed];
  const rateOf = (group: AnimationGroup) => rates.get(clipName(group.name)) ?? BAKE_FPS;
  const clips = new Map<string, ClipRows>();
  let rowCount = 0;
  for (const group of groups) {
    const rate = rateOf(group);
    const rows = Math.max(FEWEST_ROWS, Math.floor(((group.to - group.from) / GLTF_FPS) * rate) + 1);
    clips.set(clipName(group.name), { start: rowCount, end: rowCount + rows - 1, rate });
    rowCount += rows;
  }
  for (const group of copy.animationGroups) group.stop();
  rowCount = Math.max(rowCount, 1);
  const spareFrom = rowCount;
  rowCount += spare;
  const floatsPerRow = (skeleton.bones.length + 1) * 16;
  const boneData = new Map(sources.map((source) => [source, new Float32Array(floatsPerRow * rowCount)]));
  const sockets = new Map([...socketNodes.keys()].map((name) => [name, new Float32Array(16 * rowCount)]));
  const joints = jointNodes.map(() => new Float32Array(3 * rowCount));
  const dressed = meshes.filter((mesh) => !leftOut.has(partName(mesh)));
  yield;
  const fit = fittingOf(skeleton, dressed);
  const moving = nodes.filter((node) => !meshes.includes(node as Mesh));
  const grip = new Grip(skeleton);
  const record = (row: number, holdAs?: () => void) => {
    placeAnew(moving);
    holdAs?.();
    const raised = new Vector3(0, fit(), 0);
    skeleton.prepare(true);
    for (const [source, data] of boneData) {
      const mesh = meshes[source] as Mesh;
      data.set(skeleton.getTransformMatrices(mesh), row * floatsPerRow);
      // The mesh's bones move it in its own space.
      raise(data.subarray(row * floatsPerRow, (row + 1) * floatsPerRow), Vector3.TransformNormal(raised, Matrix.Invert(mesh.getWorldMatrix())));
    }
    for (const [name, node] of socketNodes) {
      const data = sockets.get(name) as Float32Array;
      node.getWorldMatrix().copyToArray(data, row * 16);
      raise(data.subarray(row * 16, (row + 1) * 16), raised);
    }
    for (const [joint, node] of jointNodes.entries()) bodily(node).getAbsolutePosition().add(raised).toArray(joints[joint] as Float32Array, row * 3);
  };
  if (groups.length === 0) record(0);
  const before = lent && copy.animationGroups.find((group) => clipName(group.name) === lent.after);
  if (before) {
    before.start(false);
    before.pause();
    before.goToFrame(before.from);
    before.stop();
    placeAnew(moving);
    grip.note();
  }
  for (const group of groups) {
    const rows = clips.get(clipName(group.name)) as ClipRows;
    const placed = new Set(group.targetedAnimations.map(({ target }) => target as TransformNode));
    const holdAs = borrowed.includes(group) ? () => grip.keep(placed) : undefined;
    group.start(false);
    group.pause();
    for (let row = rows.start; row <= rows.end; row += 1) {
      group.goToFrame(Math.min(group.from + ((row - rows.start) * GLTF_FPS) / rows.rate, group.to));
      record(row, holdAs);
      yield;
    }
    group.stop();
  }
  for (const group of [...copy.animationGroups, ...borrowed]) group.dispose();
  const managers = new Map(sources.map((source) => {
    const manager = new BakedVertexAnimationManager(scene);
    manager.time = SHADER_CLOCK;
    manager.texture = RawTexture.CreateRGBATexture(boneData.get(source) as Float32Array, floatsPerRow / 4, rowCount, scene, false, false, Texture.NEAREST_NEAREST, Constants.TEXTURETYPE_FLOAT);
    return [source, manager];
  }));
  const every = meshes.map((mesh, index): BodyPart => {
    const source = sourceOf[index] as number;
    const manager = managers.get(source) as BakedVertexAnimationManager;
    mesh.bakedVertexAnimationManager = manager;
    mesh.alwaysSelectAsActiveMesh = true;
    mesh.receiveShadows = true;
    mesh.isPickable = false;
    const name = partName(mesh);
    // Each fighter's colour multiplies the material's, so tinted meshes start from white; a simple copy shares its part's material.
    if (!UNTINTED.has(nearName(name))) whiten(mesh);
    return { ...sharedMesh(mesh), name, manager, far: null };
  });
  const byName = new Map(every.map((part) => [part.name, part]));
  const parts = every.filter((part) => !part.name.startsWith(FAR_PREFIX)).map((part) => ({ ...part, far: byName.get(FAR_PREFIX + part.name) ?? null }));
  const recordings = sources.map((source) => ({ data: boneData.get(source) as Float32Array, texture: managers.get(source)?.texture ?? null, meshInverse: Matrix.Invert((meshes[source] as Mesh).getWorldMatrix()) }));
  // Matrices are kept by each bone's own number, which isn't always its place in the list.
  const bones = skeleton.bones.toSorted((one, other) => one.getIndex() - other.getIndex());
  const rows = new BodyRows({ recordings, sockets, joints, bones: bones.map(({ name }) => clipName(name)), parents: bones.map((bone) => bone.getParent()?.getIndex() ?? -1), spareFrom, count: rowCount });
  return { url, parts, clips, sockets, joints, height, skeleton, rows };
}

/** What of the body is at a joint: the hand itself, where what hangs there is put away. */
const bodily = (node: TransformNode): TransformNode => (node.getAbsolutePosition().y < PUT_AWAY ? (node.parent as TransformNode) : node);

/** Moves everything these matrices place by as much. */
function raise(matrices: Float32Array, { x, y, z }: Vector3): void {
  for (let matrix = 0; matrix < matrices.length; matrix += 16) {
    for (const [axis, by] of [x, y, z].entries()) matrices[matrix + 12 + axis] = (matrices[matrix + 12 + axis] ?? 0) + by;
  }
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
export function clipName(copied: string): string {
  return copied.replace(/^baked /, "");
}

function whiten(mesh: Mesh): void {
  const material = mesh.material;
  if (material instanceof PBRMaterial) material.albedoColor = Color3.White();
  if (material instanceof StandardMaterial) material.diffuseColor = Color3.White();
}

/** The animation setting that shows a body in this one row: the shader counts a clip's rows from its second one on, so the clip is this row and the one before. */
export function showing(row: number): readonly [number, number, number, number] {
  return [row - 1, row, 0, BAKE_FPS];
}
