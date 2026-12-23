import type { NullEngine } from "@babylonjs/core";
import { InternalTexture, InternalTextureSource } from "@babylonjs/core";

/** Lets an engine that draws nothing hold cube pictures made from numbers, which it otherwise can't. */
export function withCubeTextures(engine: NullEngine): NullEngine {
  engine.createRawCubeTexture = () => new InternalTexture(engine, InternalTextureSource.CubeRaw, true);
  return engine;
}
