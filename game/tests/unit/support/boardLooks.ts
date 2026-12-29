import { InternalTexture, InternalTextureSource, NullEngine } from "@babylonjs/core";
import { hexesOver } from "../../../src/composition/battlefieldProviders";
import { stillAir } from "../../../src/presentation/battle/babylon/atmosphere/boardAtmosphere";
import { FlatSurfaces } from "../../../src/presentation/battle/babylon/flatSurfaces";
import { NOTHING_BEYOND } from "../../../src/presentation/battle/babylon/pixel/pixelBeyond";
import { PixelBoard } from "../../../src/presentation/battle/babylon/pixel/pixelBoard";
import { PixelFires } from "../../../src/presentation/battle/babylon/pixel/pixelFires";
import { pixelSlab } from "../../../src/presentation/battle/babylon/pixel/pixelGround";
import type { PixelLens } from "../../../src/presentation/battle/babylon/pixel/pixelLens";
import { FLAT, PERSPECTIVE } from "../../../src/presentation/battle/babylon/pixel/pixelLens";
import { sunFor } from "../../../src/presentation/battle/babylon/pixel/pixelLight";
import type { PixelSetting } from "../../../src/presentation/battle/babylon/pixel/pixelSetting";
import { slabGround } from "../../../src/presentation/battle/babylon/slabGround";
import { SmoothBoard } from "../../../src/presentation/battle/babylon/smoothBoard";
import type { SightKeeper } from "../../../src/presentation/battle/boardSight";
import type { BoardStage } from "../../../src/presentation/battle/boardStage";
import { BattleStage } from "../../../src/presentation/battle/stage/battleStage";

/** The size of the picture, and how wide an art pixel is in it, in pixels. */
export const WIDTH = 1200;
export const HEIGHT = 900;
export const PIXEL = 3;

/** A way to draw a board, its things all stand-ins as no model is found. */
export type Look = (sights: SightKeeper) => BoardStage;

/** What a board in pixel art is set in where a test doesn't look at that. */
export const PIXEL_SETTING: PixelSetting = { beyond: NOTHING_BEYOND, sunFor, ground: pixelSlab(hexesOver), fires: (scene, materials) => new PixelFires(scene, materials) };

const NO_FILES = { read: () => Promise.reject(new Error("no such file")) };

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

  const pixelsThrough = (lens: PixelLens): Look => (sights) => new BattleStage(new PixelBoard(engine, NO_FILES, { ...PIXEL_SETTING, pixelSize: PIXEL, lens }), () => null, sights);
  return {
    smooth: (sights) => new BattleStage(new SmoothBoard(engine, NO_FILES, { surfaces: (scene) => new FlatSurfaces(scene), ground: slabGround(hexesOver), atmosphere: stillAir }), () => null, sights),
    pixels: pixelsThrough(FLAT),
    pixelsInPerspective: pixelsThrough(PERSPECTIVE),
  };
}
