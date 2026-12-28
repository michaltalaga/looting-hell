import type { AssetContainer } from "@babylonjs/core";
import { Color3, Mesh, PBRMaterial, StandardMaterial } from "@babylonjs/core";
import { UNTINTED } from "../../../figures/body";
import { Matrix } from "../../../space/matrix";
import { partName } from "../modelPieces";
import { notesOn } from "../notes";
import { copyOf, jointsOf, nameInModel } from "./modelCopy";

/** A part's simple copy is named after it with this in front. */
const FAR_PREFIX = "far-";

/** A part of a body cast in a mould. */
export interface CastPart {
  readonly mesh: Mesh;
  /** The part's name in the model; a simple copy of a part has that one's. */
  readonly of: string;
  /** Whether it is the simple copy, seen from afar. */
  readonly isFar: boolean;
  /** Which of the mould's `inverses` goes with how it sits in the model. */
  readonly source: number;
}

/** What bodies of one model are cast in, as many as show different moves of it: what is the same in all of them is worked out once. */
export interface BodyMould {
  /** What undoes how each of those parts sits in the model that sit differently: bones move all that sit alike by the same matrices. */
  readonly inverses: readonly Matrix[];
  /** Every bone as Babylon numbers them, with the number of the one it hangs from, -1 for none. */
  readonly bones: readonly { readonly name: string; readonly parent: number }[];
  /** The bones that have a place of their own. */
  readonly jointNames: readonly string[];
  readonly notes: ReadonlyMap<string, unknown>;
  /** How tall it is as modelled, in metres. */
  readonly height: number;
  /** One more body, none of it seen yet. */
  cast(): readonly CastPart[];
}

const MOULDS = new WeakMap<AssetContainer, BodyMould>();

/** The mould of a body's model, made as it is first asked for. `url` is what it is called where it has no bones. */
export function mouldOf(url: string, container: AssetContainer): BodyMould {
  const known = MOULDS.get(container);
  if (known) return known;
  const mould = makeMould(url, container);
  MOULDS.set(container, mould);
  return mould;
}

function makeMould(url: string, container: AssetContainer): BodyMould {
  const copy = copyOf(url, container);
  for (const group of copy.clips) group.dispose();
  const joints = jointsOf(copy);
  // Matrices are kept by each bone's own number, which isn't always its place in the list.
  const bones = copy.skeleton.bones.toSorted((one, other) => one.getIndex() - other.getIndex());
  const parts = copy.meshes.map((mesh) => {
    const name = partName(mesh);
    const isFar = name.startsWith(FAR_PREFIX);
    const of = isFar ? name.slice(FAR_PREFIX.length) : name;
    // Each fighter's colour multiplies the material's, so tinted meshes start from white; a simple copy shares its part's material.
    if (!UNTINTED.has(of)) whiten(mesh);
    return { mesh, of, isFar, source: copy.sourceOf(mesh) };
  });
  return {
    inverses: copy.sources.map((source) => Matrix.Invert(source.getWorldMatrix())),
    bones: bones.map((bone) => ({ name: nameInModel(bone.name), parent: bone.getParent()?.getIndex() ?? -1 })),
    jointNames: joints.map(({ bone }) => nameInModel(bone.name)),
    notes: new Map(joints.flatMap(({ bone, node }) => {
      const said = notesOn(node);
      return said === undefined ? [] : [[nameInModel(bone.name), said] as const];
    })),
    height: Math.max(0, ...copy.meshes.map((mesh) => mesh.getBoundingInfo().boundingBox.maximumWorld.y)),
    cast: () => parts.map(({ mesh, ...part }) => ({ ...part, mesh: another(mesh) })),
  };
}

/** One more mesh that is just like this one and stands where it does, sharing its shape, its bones and its material. Babylon's own way of copying one goes through all it holds and measures it anew. */
function another(mesh: Mesh): Mesh {
  const twin = new Mesh(mesh.name, mesh.getScene(), mesh.parent);
  mesh.geometry?.applyToMesh(twin);
  twin.position = mesh.position;
  twin.rotationQuaternion = mesh.rotationQuaternion;
  twin.scaling = mesh.scaling;
  twin.material = mesh.material;
  twin.skeleton = mesh.skeleton;
  twin.sideOrientation = mesh.sideOrientation;
  twin.numBoneInfluencers = mesh.numBoneInfluencers;
  twin.useVertexColors = mesh.useVertexColors;
  twin.hasVertexAlpha = mesh.hasVertexAlpha;
  twin.receiveShadows = true;
  return twin;
}

function whiten({ material }: Mesh): void {
  if (material instanceof PBRMaterial) material.albedoColor = Color3.White();
  if (material instanceof StandardMaterial) material.diffuseColor = Color3.White();
}
