import type { NullEngine } from "@babylonjs/core";
import { InternalTexture, InternalTextureSource } from "@babylonjs/core";

/** Lets an engine that draws nothing hold pictures made from numbers or drawn on the page, cubes among them, ready to be drawn with: it otherwise can't, or never says they are ready. */
export function withCubeTextures(engine: NullEngine): NullEngine {
  engine.createRawCubeTexture = () => ready(engine, InternalTextureSource.CubeRaw);
  engine.createRawTexture = () => ready(engine, InternalTextureSource.Raw);
  engine.createDynamicTexture = () => ready(engine, InternalTextureSource.Dynamic);
  return engine;
}

const ready = (engine: NullEngine, source: InternalTextureSource) => Object.assign(new InternalTexture(engine, source, true), { isReady: true });
