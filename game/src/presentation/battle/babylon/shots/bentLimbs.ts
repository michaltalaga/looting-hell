import type { Mesh } from "@babylonjs/core";
import { Bone, Skeleton, VertexBuffer } from "@babylonjs/core";
import type { ModelPiece } from "../../../engine/drawnPart";
import type { BowLimb } from "../../../figures/bow/bowLimb";
import { BENDS, JOINTS } from "../../../figures/bow/bowLimb";
import type { Bowstring } from "../../../figures/bow/bowstring";
import { Matrix } from "../../../space/matrix";
import { rowsPlayer } from "../bakedRows";
import { engineMatrix } from "../engineSpace";

/** How many bones may move a corner. */
const BONES_PER_CORNER = 4;

type Limb = Pick<ModelPiece, "local" | "corners"> & { readonly mesh: Mesh };

/** Has the limbs of a bow or a crossbow, a mesh for each of its pieces, bend with its string from now on, as the graphics card draws them. */
export function bendLimbs(string: Bowstring | null, pieces: readonly Limb[]): void {
  for (const { limb, meshes } of string?.limbs ?? []) for (const index of meshes) giveJoints(pieces[index] as Limb, limb);
}

/** Hangs a limb's mesh on its joints, and records how they are in every bend, a row each. */
function giveJoints({ mesh, local, corners }: Limb, limb: BowLimb): void {
  const scene = mesh.getScene();
  const skeleton = new Skeleton(`${mesh.name} limb`, `${mesh.uniqueId} limb`, scene);
  for (let joint = 0; joint < JOINTS; joint += 1) new Bone(`joint ${joint}`, skeleton, null, engineMatrix(Matrix.Identity()));
  mesh.skeleton = skeleton;
  mesh.setVerticesData(
    VertexBuffer.MatricesIndicesKind,
    Float32Array.from(corners.flatMap((corner) => {
      const at = Math.floor(limb.jointAt(corner));
      return [at, Math.min(at + 1, JOINTS - 1), 0, 0];
    })),
    false,
    BONES_PER_CORNER,
  );
  mesh.setVerticesData(
    VertexBuffer.MatricesWeightsKind,
    Float32Array.from(corners.flatMap((corner) => {
      const past = limb.jointAt(corner) % 1;
      return [1 - past, past, 0, 0];
    })),
    false,
    BONES_PER_CORNER,
  );
  // The joints move it in the model, and the shader in its own space.
  const back = Matrix.Invert(local);
  const rows = Array.from({ length: BENDS + 1 }, (_, bend) => [...limb.jointsIn(bend).map((joint) => local.multiply(joint).multiply(back)), Matrix.Identity()]);
  const player = rowsPlayer(Float32Array.from(rows.flatMap((joints) => joints.flatMap((joint) => Array.from(joint.m)))), rows.length, scene);
  mesh.bakedVertexAnimationManager = player;
  mesh.onDisposeObservable.addOnce(() => {
    skeleton.dispose();
    player.dispose(true);
  });
}
