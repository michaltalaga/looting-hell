import type { BaseTexture, Scene, ThinEngine } from "@babylonjs/core";
import { BakedVertexAnimationManager, Constants, RawTexture, Texture } from "@babylonjs/core";
import { BAKE_FPS } from "../../figures/body";

/** The shader's own clock stands at this many seconds, past its first round of any one row: which row is shown is worked out here, for each thing drawn. */
const SHADER_CLOCK = 1;

/** Has the graphics card move meshes' corners by these bone matrices, one row for each way their bones may be held. */
export function rowsPlayer(matrices: Float32Array, rows: number, scene: Scene): BakedVertexAnimationManager {
  const manager = new BakedVertexAnimationManager(scene);
  manager.time = SHADER_CLOCK;
  manager.texture = RawTexture.CreateRGBATexture(matrices, matrices.length / rows / 4, rows, scene, false, false, Texture.NEAREST_NEAREST, Constants.TEXTURETYPE_FLOAT);
  return manager;
}

/** Hands the graphics card one row of those anew, so many numbers of the matrices. */
export function rewriteRow(texture: BaseTexture | null, matrices: Float32Array, row: number, floats: number): void {
  const [internal, scene] = [texture?.getInternalTexture(), texture?.getScene()];
  if (internal && scene) (scene.getEngine() as ThinEngine).updateTextureData(internal, matrices.subarray(row * floats, (row + 1) * floats), 0, row, floats / 4, 1);
}

/** The animation setting that shows a mesh in this one row: the shader counts a clip's rows from its second one on, so the clip is this row and the one before. */
export function showing(row: number): readonly [number, number, number, number] {
  return [row - 1, row, 0, BAKE_FPS];
}
