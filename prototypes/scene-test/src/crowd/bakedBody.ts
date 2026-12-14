// Fighter bodies animated entirely on the graphics card from data recorded at
// build time (scripts/bake-fighter.mjs). Each team's bodies are one batch per
// body part, so all fighters cost a handful of draw calls and no bone work on
// the CPU. Weapons follow the hand using the hand track recorded in the bake.

import {
  BakedVertexAnimationManager,
  Constants,
  LoadAssetContainerAsync,
  Matrix,
  type Mesh,
  Quaternion,
  RawTexture,
  type Scene,
  Texture,
  Vector3,
} from "@babylonjs/core";
import { FIGHTER_POSES, type FighterPose } from "../fighterView";
import { type BakedClip, ClipBlender } from "./clipBlender";
import type { CrowdBody } from "./crowdBody";
import { InstanceBatch } from "./instanceBatch";
import type { CrowdMaterials } from "./teamLook";

const BAKE_VERSION = 2;
const MATRIX_FLOATS = 16;

/** Weapon grip relative to the hand bone, in metres and radians. */
const GRIP_ALONG_HAND = 0.075;
const GRIP_OUT_OF_PALM = 0.03;
const GRIP_TILT = Math.PI / 2;

interface BakeMeta {
  version: number;
  model: string;
  boneCount: number;
  texture: { width: number; height: number; byteLength: number };
  hand: { byteOffset: number; frames: number };
  clips: Record<FighterPose, BakedClip>;
}

async function fetchOk(url: string): Promise<Response> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res;
}

function lengthOfRow(m: Float32Array, row: number): number {
  const o = row * 4;
  return Math.hypot(m[o], m[o + 1], m[o + 2]);
}

/** Loads the baked animation and the matching model from `baseUrl` (e.g. "baked/"). */
export async function loadBakedBody(scene: Scene, materials: CrowdMaterials, baseUrl: string): Promise<BakedBody> {
  const [meta, data] = await Promise.all([
    fetchOk(`${baseUrl}fighter.json`).then((r) => r.json() as Promise<BakeMeta>),
    fetchOk(`${baseUrl}fighter.bin`).then((r) => r.arrayBuffer()),
  ]);
  if (meta.version !== BAKE_VERSION) throw new Error(`baked animation is version ${meta.version}, expected ${BAKE_VERSION}`);
  for (const pose of FIGHTER_POSES) if (!meta.clips[pose]) throw new Error(`baked animation has no "${pose}" clip`);

  const container = await LoadAssetContainerAsync(`${baseUrl}${meta.model}`, scene);
  const skeleton = container.skeletons[0];
  const parts = container.meshes.filter((m): m is Mesh => m.skeleton === skeleton && m.getTotalVertices() > 0);
  if (!skeleton || parts.length === 0) throw new Error("fighter model has no skinned mesh");
  if (skeleton.bones.length !== meta.boneCount) throw new Error("fighter model does not match its baked animation");

  // The bake recorded bone matrices relative to the model's own transform, so
  // every body part must keep exactly that transform.
  for (const p of parts) p.computeWorldMatrix(true);
  const modelWorld = parts[0].getWorldMatrix().clone();
  if (!parts.every((p) => p.getWorldMatrix().equalsWithEpsilon(modelWorld, 1e-6))) {
    throw new Error("fighter body parts have different transforms");
  }
  for (const ag of container.animationGroups) ag.dispose();
  // The skeleton is kept only because Babylon's materials need one to enable
  // skinning; nothing animates it, so it is never recomputed.
  for (const bone of skeleton.bones) bone.linkTransformNode(null);

  const { width, height, byteLength } = meta.texture;
  const texture = RawTexture.CreateRGBATexture(
    new Uint16Array(data, 0, byteLength / 2),
    width,
    height,
    scene,
    false,
    false,
    Texture.NEAREST_SAMPLINGMODE,
    Constants.TEXTURETYPE_HALF_FLOAT,
  );
  texture.name = "fighterAnimation";
  const manager = new BakedVertexAnimationManager(scene);
  manager.texture = texture;
  const hand = new Float32Array(data, meta.hand.byteOffset, meta.hand.frames * MATRIX_FLOATS);

  const teams = materials.teams.map((mats, team) => {
    const meshes = parts.map((part) => {
      const mesh = part.clone(`team${team}-${part.name}`, null, true)!;
      mesh.parent = null; // the model's transform is applied by freezeWorldMatrix below
      // Babylon keeps per-instance attributes on the geometry, so each team's
      // batch needs its own copy or the teams overwrite each other's animation.
      mesh.makeGeometryUnique();
      mesh.skeleton = skeleton;
      mesh.material = part.name.includes("Joints") ? mats.iron : mats.cloth;
      mesh.bakedVertexAnimationManager = manager;
      mesh.receiveShadows = true;
      mesh.freezeWorldMatrix(modelWorld, true);
      return mesh;
    });
    return { meshes, batch: new InstanceBatch(meshes, true) };
  });
  return new BakedBody(teams, meta.clips, hand, modelWorld);
}

export class BakedBody implements CrowdBody<ClipBlender> {
  readonly notice = null;
  readonly casters: readonly Mesh[];
  private readonly batches: InstanceBatch[];
  private readonly modelWorldInverse: Matrix;
  // Scratch values, reused every call to avoid garbage.
  private readonly tmp = new Matrix();
  private readonly instance = new Matrix();
  private readonly handBlend = new Float32Array(MATRIX_FLOATS);
  private readonly handMatrix = new Matrix();
  private readonly gripLocal = new Matrix();
  private readonly gripScale = new Vector3();
  private readonly gripOffset = new Vector3();
  private readonly gripRotation = Quaternion.RotationAxis(Vector3.Right(), GRIP_TILT);
  private readonly mirrorX = Matrix.Scaling(-1, 1, 1);

  constructor(
    teams: { meshes: Mesh[]; batch: InstanceBatch }[],
    private readonly clips: Readonly<Record<FighterPose, BakedClip>>,
    private readonly hand: Float32Array,
    private readonly modelWorld: Matrix,
  ) {
    this.batches = teams.map((t) => t.batch);
    this.casters = teams.flatMap((t) => t.meshes);
    this.modelWorldInverse = Matrix.Invert(modelWorld);
  }

  createAnimator(pose: FighterPose, phase: number): ClipBlender {
    return new ClipBlender(this.clips, pose, phase);
  }

  beginFrame(): void {
    for (const b of this.batches) b.begin();
  }

  addBody(team: number, placement: Matrix, anim: ClipBlender): void {
    // Thin instances are applied inside the mesh's own transform, so the
    // placement is moved into that space: model × placement × model⁻¹.
    this.modelWorld.multiplyToRef(placement, this.tmp);
    this.tmp.multiplyToRef(this.modelWorldInverse, this.instance);
    this.batches[team].add(this.instance, anim.rowA, anim.rowB, anim.weightB);
  }

  gripMatrix(placement: Matrix, anim: ClipBlender, out: Matrix): void {
    // Blend the two hand matrices the same way the GPU blends the bones, so the
    // weapon stays glued to the drawn hand.
    const h = this.handBlend;
    const a = anim.rowA * MATRIX_FLOATS;
    const b = anim.rowB * MATRIX_FLOATS;
    const w = anim.weightB;
    for (let i = 0; i < MATRIX_FLOATS; i++) h[i] = this.hand[a + i] * (1 - w) + this.hand[b + i] * w;
    Matrix.FromArrayToRef(h, 0, this.handMatrix);

    // The hand bone is scaled (the model is in centimetres): undo that for the weapon.
    const sx = lengthOfRow(h, 0);
    const sy = lengthOfRow(h, 1);
    const sz = lengthOfRow(h, 2);
    this.gripScale.set(1 / sx, 1 / sy, 1 / sz);
    this.gripOffset.set(0, GRIP_ALONG_HAND / sy, GRIP_OUT_OF_PALM / sz);
    Matrix.ComposeToRef(this.gripScale, this.gripRotation, this.gripOffset, this.gripLocal);
    this.gripLocal.multiplyToRef(this.handMatrix, this.tmp);
    this.tmp.multiplyToRef(placement, out);
    // The model is mirrored; a mirrored weapon would draw inside out. Weapons are
    // symmetric left to right, so flipping them back changes nothing visible.
    if (out.determinant() < 0) {
      this.mirrorX.multiplyToRef(out, this.tmp);
      out.copyFrom(this.tmp);
    }
  }

  endFrame(): void {
    for (const b of this.batches) b.end();
  }
}
