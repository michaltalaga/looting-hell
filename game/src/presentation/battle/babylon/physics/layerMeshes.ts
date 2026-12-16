import { Bone, Mesh, Skeleton, VertexBuffer, VertexData } from "@babylonjs/core";
import type { Scene } from "@babylonjs/core";
import type { EffectsBody } from "./effectsCrowd.ts";
import { compact, splitTriangles, vertexOwners } from "./pieceSplit.ts";
import type { Rig } from "./rig.ts";

/** What a piece keeps of its mesh's vertices, besides where its bones are. */
const KEPT_KINDS = [VertexBuffer.PositionKind, VertexBuffer.NormalKind, VertexBuffer.UVKind, VertexBuffer.UV2Kind, VertexBuffer.ColorKind];
const INFLUENCES = 4;

/** Copies of a body's part meshes, with their skeleton and look, for a layer to draw ragdolls with. */
export function ragdollMeshes(body: EffectsBody, name: string): Mesh[] {
  return copiesOf(body.parts, name);
}

/**
 * A body's part meshes cut along the ragdoll's parts: each triangle goes with one part, and each
 * piece follows only its part's matrix, so pieces fly apart without stretching. The pieces of one
 * mesh stay one mesh, so all of a body's pieces draw in as many calls as it has meshes.
 */
export function pieceMeshes(scene: Scene, body: EffectsBody, rig: Rig, name: string): Mesh[] {
  const skeleton = new Skeleton(`${name}-skeleton`, `${name}-skeleton`, scene);
  for (const part of rig.parts) new Bone(part.spec.name, skeleton);
  return body.parts.map((part) => {
    const mesh = new Mesh(`${name}-${part.name}`, scene);
    piecesOf(part, rig).applyToMesh(mesh);
    mesh.parent = part.parent;
    mesh.position.copyFrom(part.position);
    mesh.rotationQuaternion = part.rotationQuaternion?.clone() ?? null;
    mesh.rotation.copyFrom(part.rotation);
    mesh.scaling.copyFrom(part.scaling);
    mesh.skeleton = skeleton;
    mesh.numBoneInfluencers = 1;
    const material = part.material?.clone(`${name}-${part.material.name}`) ?? null;
    // A piece is an open shell: show the inside of the cut too.
    if (material) material.backFaceCulling = false;
    mesh.material = material;
    return mesh;
  });
}

/**
 * Copies of meshes, with their skeleton and look, for another layer. Each copy gets its own
 * vertex buffers: Babylon keeps a mesh's thin instances in its geometry, so a shared one would
 * mix two layers' instances up.
 */
export function copiesOf(meshes: readonly Mesh[], name: string): Mesh[] {
  return meshes.map((mesh) => {
    const copy = mesh.clone(`${name}-${mesh.name}`, null, true, false);
    copy.makeGeometryUnique();
    copy.isVisible = true;
    copy.parent = mesh.parent;
    copy.skeleton = mesh.skeleton;
    return copy;
  });
}

function piecesOf(part: Mesh, rig: Rig): VertexData {
  const owners = vertexOwners(part.getVerticesData(VertexBuffer.MatricesIndicesKind) ?? [], part.getVerticesData(VertexBuffer.MatricesWeightsKind) ?? [], rig.owner);
  const byPart = splitTriangles(part.getIndices() ?? [], owners, rig.parts.length);
  const kinds = KEPT_KINDS.filter((kind) => part.isVerticesDataPresent(kind)).map((kind) => ({ kind, size: part.getVertexBuffer(kind)!.getSize(), from: part.getVerticesData(kind)!, to: [] as number[] }));
  const indices: number[] = [];
  const boneIndices: number[] = [];
  const boneWeights: number[] = [];
  for (const [piece, triangles] of byPart.entries()) {
    const kept = compact(triangles);
    const base = boneIndices.length / INFLUENCES;
    for (const index of kept.indices) indices.push(base + index);
    for (const vertex of kept.source) {
      for (const { size, from, to } of kinds) for (let at = 0; at < size; at++) to.push(from[vertex * size + at]!);
      boneIndices.push(piece, 0, 0, 0);
      boneWeights.push(1, 0, 0, 0);
    }
  }
  const data = new VertexData();
  for (const { kind, to } of kinds) data.set(to, kind);
  data.indices = indices;
  data.matricesIndices = boneIndices;
  data.matricesWeights = boneWeights;
  return data;
}
