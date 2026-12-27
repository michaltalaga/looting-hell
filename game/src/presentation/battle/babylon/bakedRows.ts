import { BakedVertexAnimationManager, Constants, RawTexture, Texture } from "@babylonjs/core";
import type { Scene } from "@babylonjs/core";

/** Rows of the animation texture per second of animation, for a clip not asked for finer. */
export const BAKE_FPS = 30;
/** The shader's own clock stands at this many seconds, past its first round of any one row: which row is shown is worked out here, for each thing drawn. */
const SHADER_CLOCK = 1;

/** Has the graphics card move meshes' corners by these bone matrices, one row for each way their bones may be held. */
export function rowsPlayer(matrices: Float32Array, rows: number, scene: Scene): BakedVertexAnimationManager {
  const manager = new BakedVertexAnimationManager(scene);
  manager.time = SHADER_CLOCK;
  manager.texture = RawTexture.CreateRGBATexture(matrices, matrices.length / rows / 4, rows, scene, false, false, Texture.NEAREST_NEAREST, Constants.TEXTURETYPE_FLOAT);
  return manager;
}

/** The animation setting that shows a mesh in this one row: the shader counts a clip's rows from its second one on, so the clip is this row and the one before. */
export function showing(row: number): readonly [number, number, number, number] {
  return [row - 1, row, 0, BAKE_FPS];
}
