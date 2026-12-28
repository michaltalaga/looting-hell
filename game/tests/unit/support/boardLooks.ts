import { InternalTexture, InternalTextureSource, NullEngine } from "@babylonjs/core";
import { stillAir } from "../../../src/presentation/battle/babylon/atmosphere/boardAtmosphere";
import { BattleStage } from "../../../src/presentation/battle/babylon/battleStage";
import { FlatSurfaces } from "../../../src/presentation/battle/babylon/flatSurfaces";
import { NOTHING_BEYOND } from "../../../src/presentation/battle/babylon/pixel/pixelBeyond";
import { PixelFires } from "../../../src/presentation/battle/babylon/pixel/pixelFires";
import { pixelSlab } from "../../../src/presentation/battle/babylon/pixel/pixelGround";
import type { PixelLens } from "../../../src/presentation/battle/babylon/pixel/pixelLens";
import { FLAT, PERSPECTIVE } from "../../../src/presentation/battle/babylon/pixel/pixelLens";
import { sunFor } from "../../../src/presentation/battle/babylon/pixel/pixelLight";
import type { PixelSetting } from "../../../src/presentation/battle/babylon/pixel/pixelSetting";
import { PixelStage } from "../../../src/presentation/battle/babylon/pixel/pixelStage";
import { slabGround } from "../../../src/presentation/battle/babylon/slabGround";
import type { SightKeeper } from "../../../src/presentation/battle/boardSight";
import type { BoardStage } from "../../../src/presentation/battle/boardStage";
import { HexSpace } from "../../../src/rules/battle/hexSpace";

/** The size of the picture, and how wide an art pixel is in it, in pixels. */
export const WIDTH = 1200;
export const HEIGHT = 900;
export const PIXEL = 3;

/** A way to draw a board, its things all stand-ins as no model is found. */
export type Look = (sights: SightKeeper) => BoardStage;

/** What a board in pixel art is set in where a test doesn't look at that. */
export const PIXEL_SETTING: PixelSetting = { beyond: NOTHING_BEYOND, sunFor, ground: pixelSlab((board) => new HexSpace(board)), fires: (scene, materials) => new PixelFires(scene, materials) };

const NO_FILES = () => Promise.reject(new Error("no such file"));

/** The looks a battle is drawn in, on an engine of its own for each test of a file. The tests need a page (jsdom). */
export function stageLooks({ beforeEach, afterEach }: { readonly beforeEach: (ready: () => void) => void; readonly afterEach: (over: () => void) => void }): Readonly<Record<"smooth" | "pixels" | "pixelsInPerspective", Look>> {
  let engine: NullEngine;

  beforeEach(() => {
    engine = new NullEngine({ renderWidth: WIDTH, renderHeight: HEIGHT, textureSize: 512, deterministicLockstep: false, lockstepMaxSteps: 1 });
    const canvas = document.createElement("canvas");
    engine.getRenderingCanvas = () => canvas;
    // The null engine has no depth textures of its own.
    engine.createDepthStencilTexture = () => new InternalTexture(engine, InternalTextureSource.DepthStencil);
  });

  afterEach(() => engine.dispose());

  const pixelsThrough = (lens: PixelLens): Look => (sights) => new PixelStage(engine, NO_FILES, () => null, { ...PIXEL_SETTING, pixelSize: PIXEL, lens, sights });
  return {
    smooth: (sights) => new BattleStage(engine, NO_FILES, () => null, { surfaces: (scene) => new FlatSurfaces(scene), ground: slabGround((board) => new HexSpace(board)), atmosphere: stillAir, sights }),
    pixels: pixelsThrough(FLAT),
    pixelsInPerspective: pixelsThrough(PERSPECTIVE),
  };
}
