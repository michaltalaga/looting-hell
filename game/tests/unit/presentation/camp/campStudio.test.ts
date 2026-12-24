// @vitest-environment jsdom
import { InternalTexture, InternalTextureSource, NullEngine } from "@babylonjs/core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CampStudio } from "../../../../src/presentation/camp/babylon/campStudio";
import type { StudioCanvasFactory } from "../../../../src/presentation/battle/babylon/studioCanvas";
import { POSES } from "../../../../src/presentation/camp/road/poses";
import { withCubeTextures } from "../../support/cubeTextures";
import { tinyClips, tinyFigure, tinyPart } from "../../admin/stage/tinyModels";
import { pixelArt, smoothArt } from "../../../../src/presentation/camp/babylon/campArt";
import { building, CAMP_CLIPS, LOOK } from "./campFixtures";

const PIXEL = 3;
const engines: NullEngine[] = [];
const sizes: [number, number][] = [];
const makeCanvas: StudioCanvasFactory = (width, height) => {
  const engine = withCubeTextures(new NullEngine({ renderWidth: width, renderHeight: height, textureSize: 256, deterministicLockstep: false, lockstepMaxSteps: 1 }));
  engine.createDepthStencilTexture = () => new InternalTexture(engine, InternalTextureSource.DepthStencil);
  engines.push(engine);
  sizes.push([width, height]);
  return { engine, picture: () => `${engine.scenes[0]?.meshes.filter((mesh) => mesh.getTotalVertices() > 0).length ?? 0} meshes` };
};
const read = (url: string) => {
  if (url === CAMP_CLIPS) return Promise.resolve(tinyClips(Object.values(POSES).map(({ clip }) => clip)));
  if (url === "/missing-1.glb") return Promise.reject(new Error("no such model"));
  return Promise.resolve(url === "/figure.glb" ? tinyFigure() : tinyPart(1));
};

afterEach(() => {
  engines.length = 0;
  sizes.length = 0;
  vi.restoreAllMocks();
});

describe.each([["ordinary 3D", smoothArt], ["pixel art", pixelArt(PIXEL)]])("the camp's studio in %s", (_, { studio: studioArt }) => {
  it("takes a tall picture of a fighter and a wide one of a building, and frees what drew it", async () => {
    const studio = new CampStudio(makeCanvas, read, studioArt);
    const pictures = await Promise.all([studio.fighter(LOOK, "rioter", false, null), studio.fighter(LOOK, "rioter", true, null), studio.building(LOOK, building("smithy", 1), null)]);
    expect(pictures.every((picture) => /^[1-9]\d* meshes$/.test(picture ?? ""))).toBe(true);
    const [fighter, , smithy] = sizes;
    expect(fighter?.[1]).toBeGreaterThan(fighter?.[0] ?? 0);
    expect(smithy?.[0]).toBeGreaterThan(smithy?.[1] ?? 0);
    expect(engines.map((engine) => engine.isDisposed)).toEqual([true, true, true]);
  });

  it("takes none of a fighter with no figure", async () => {
    expect(await new CampStudio(makeCanvas, read, studioArt).fighter(LOOK, "ghost", false, null)).toBeNull();
    expect(engines).toHaveLength(0);
  });

  it("takes none where nothing can be drawn", async () => {
    const failing: StudioCanvasFactory = () => {
      throw new Error("no WebGL");
    };
    await expect(new CampStudio(failing, read, studioArt).building(LOOK, building("smithy", 1), null)).rejects.toThrow();
  });
});

describe("how large the studio's pictures are", () => {
  const ROOM = { width: 301, height: 200 };
  const USUAL = { width: 480, height: 340 };

  it("is always the same in ordinary 3D, which the page can make smaller", () => {
    expect(smoothArt.studio.sizeFor(USUAL, ROOM)).toEqual(USUAL);
  });

  it("is as many whole pixels as fit the room in pixel art, on a sharper screen too", () => {
    const { studio } = pixelArt(PIXEL);
    expect(studio.sizeFor(USUAL, ROOM)).toEqual({ width: 300, height: 198 });
    vi.stubGlobal("devicePixelRatio", 2);
    expect(studio.sizeFor(USUAL, ROOM)).toEqual({ width: 600, height: 396 });
    vi.unstubAllGlobals();
  });

  it("keeps enough pixels in a low room to tell what is shown", () => {
    const { height } = pixelArt(PIXEL).studio.sizeFor(USUAL, { width: 90, height: 60 });
    expect(height).toBe(60);
    expect(pixelArt(PIXEL).studio.sizeFor(USUAL, { width: 1, height: 1 })).toEqual({ width: 1, height: 1 });
  });
});
