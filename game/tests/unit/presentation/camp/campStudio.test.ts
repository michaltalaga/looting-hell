// @vitest-environment jsdom
import { InternalTexture, InternalTextureSource, NullEngine, OutlineRenderer } from "@babylonjs/core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CampBand } from "../../../../src/presentation/camp/babylon/campBand";
import { CampStudio } from "../../../../src/presentation/camp/babylon/campStudio";
import type { StudioCanvasFactory } from "../../../../src/presentation/battle/babylon/studioCanvas";
import { POSES } from "../../../../src/presentation/camp/road/poses";
import { withCubeTextures } from "../../support/cubeTextures";
import { tinyClips, tinyFigure, tinyPart } from "../../admin/stage/tinyModels";
import { drawnArt, pixelArt, smoothArt } from "../../../../src/presentation/camp/babylon/campArt";
import { CAMP_CLIPS, LOOK } from "./campFixtures";

const PIXEL = 3;
const engines: NullEngine[] = [];
const sizes: [number, number][] = [];
const makeCanvas: StudioCanvasFactory = (width, height) => {
  const engine = withCubeTextures(new NullEngine({ renderWidth: width, renderHeight: height, textureSize: 256, deterministicLockstep: false, lockstepMaxSteps: 1 }));
  engine.createDepthStencilTexture = () => new InternalTexture(engine, InternalTextureSource.DepthStencil);
  engines.push(engine);
  return { engine, picture: () => `${engine.scenes[0]?.meshes.filter((mesh) => mesh.getTotalVertices() > 0 && mesh.isVisible).length ?? 0} meshes`, copyTo: () => undefined, resize: (...size) => void sizes.push(size) };
};
const read = (url: string) => {
  if (url === CAMP_CLIPS) return Promise.resolve(tinyClips(Object.values(POSES).map(({ clip }) => clip)));
  return Promise.resolve(url === "/figure.glb" ? tinyFigure() : tinyPart(1));
};

afterEach(() => {
  engines.length = 0;
  sizes.length = 0;
  vi.restoreAllMocks();
});

describe.each([["ordinary 3D", smoothArt], ["pixel art", pixelArt(PIXEL)], ["squares, drawn by an AI", drawnArt(PIXEL)]])("the camp's studio in %s", (_, { studio: studioArt }) => {
  it("takes tall pictures of fighters, whole or wounded, one after another in one place, until it rests", async () => {
    const studio = new CampStudio(makeCanvas, read, studioArt);
    const take = (wounded: boolean) => studio.fighter(LOOK, { recruitId: "rioter" }, wounded, null);
    const pictures = await Promise.all([take(false), take(true)]);
    for (const picture of pictures) expect(picture).toMatch(/^[1-9]\d* meshes$/);
    expect(sizes).toHaveLength(2);
    for (const [width, height] of sizes) expect(height).toBeGreaterThan(width);
    expect(engines.map((engine) => engine.isDisposed)).toEqual([false]);
    studio.rest();
    await expect.poll(() => engines.map((engine) => engine.isDisposed)).toEqual([true]);
    expect(await take(false)).toBe(pictures[0]);
    expect(engines).toHaveLength(2);
  });

  it("leaves nobody and nothing of one picture in the next", async () => {
    const studio = new CampStudio(makeCanvas, read, studioArt);
    const alone = [await studio.relic(LOOK, "toe", null), await studio.fighter(LOOK, { recruitId: "rioter" }, false, null)];
    expect([await studio.relic(LOOK, "toe", null), await studio.fighter(LOOK, { recruitId: "rioter" }, false, null)]).toEqual(alone);
    expect(alone[0]).not.toBe(alone[1]);
  });

  it("takes none of a fighter without what they hold, where that can't be had, and goes on with the next", async () => {
    const studio = new CampStudio(makeCanvas, (url) => (url === "/pan.glb" ? Promise.reject(new Error("no such file")) : read(url)), studioArt);
    const fighter = studio.fighter(LOOK, { recruitId: "rioter" }, false, null);
    const relic = studio.relic(LOOK, "toe", null);
    await expect(fighter).rejects.toThrow();
    expect(await relic).toMatch(/^[1-9]\d* meshes$/);
  });

  it("draws a fighter turned as far as asked onto a canvas, in their turn among the pictures, and nobody with no figure", async () => {
    const copied: HTMLCanvasElement[] = [];
    const show = vi.spyOn(CampBand.prototype, "show");
    const studio = new CampStudio((...size) => ({ ...makeCanvas(...size), copyTo: (canvas) => void copied.push(canvas) }), read, studioArt);
    const [first, second] = [document.createElement("canvas"), document.createElement("canvas")];
    const picture = studio.fighter(LOOK, { recruitId: "rioter" }, false, null);
    await Promise.all([studio.turned(LOOK, { recruitId: "rioter" }, false, 0, first, null), studio.turned(LOOK, { recruitId: "rioter" }, false, 90, second, null)]);
    expect(await picture).toMatch(/^[1-9]\d* meshes$/);
    expect(copied).toEqual([first, second]);
    const [asPictured, unturned, turned] = show.mock.calls.flatMap(([people]) => people.map(({ turn }) => turn)) as [number, number, number];
    expect(unturned).toBe(asPictured);
    expect(Math.abs(turned - unturned)).toBe(90);
    await studio.turned(LOOK, { recruitId: "ghost" }, false, 0, first, null);
    expect(copied).toHaveLength(2);
  });

  it("takes none of a fighter with no figure", async () => {
    expect(await new CampStudio(makeCanvas, read, studioArt).fighter(LOOK, { recruitId: "ghost" }, false, null)).toBeNull();
    expect(engines).toHaveLength(0);
  });

  it("takes a square picture of a relic alone, and none of coin", async () => {
    const studio = new CampStudio(makeCanvas, read, studioArt);
    expect(await studio.relic(LOOK, "toe", null)).toMatch(/^[1-9]\d* meshes$/);
    expect(sizes).toHaveLength(1);
    expect(sizes[0]?.[0]).toBe(sizes[0]?.[1]);
    expect(await studio.relic(LOOK, "gold", null)).toBeNull();
    expect(sizes).toHaveLength(1);
  });

  it("takes a picture of a weapon the same way, as wide and high as its place, and none of what has no model", async () => {
    const studio = new CampStudio(makeCanvas, read, studioArt);
    expect(await studio.weapon(LOOK, "ladle", null)).toBe(await studio.relic(LOOK, "toe", null));
    expect(sizes[0]).toEqual(sizes[1]);
    expect(await studio.weapon(LOOK, "bare hands", null)).toBeNull();
    expect(sizes).toHaveLength(2);
  });

  it("takes none where nothing can be drawn", async () => {
    const failing: StudioCanvasFactory = () => {
      throw new Error("no WebGL");
    };
    await expect(new CampStudio(failing, read, studioArt).fighter(LOOK, { recruitId: "rioter" }, false, null)).rejects.toThrow();
  });
});

it("waits for the line round fighters drawn by an AI, whose shader Babylon makes later than all others", async () => {
  const lineReady = vi.spyOn(OutlineRenderer.prototype, "isReady").mockReturnValue(false);
  const studio = new CampStudio(makeCanvas, read, drawnArt(PIXEL).studio);
  let taken = false;
  const picture = studio.fighter(LOOK, { recruitId: "rioter" }, false, null).then(() => (taken = true));
  await expect.poll(() => lineReady.mock.calls.length).toBeGreaterThan(2);
  expect(taken).toBe(false);
  lineReady.mockRestore();
  await picture;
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

  it("is as many points as the room has where the picture is drawn in squares, or the page would blur them", () => {
    vi.stubGlobal("devicePixelRatio", 2);
    expect(drawnArt(PIXEL).studio.sizeFor(USUAL, ROOM)).toEqual({ width: 602, height: 400 });
    vi.unstubAllGlobals();
    expect(drawnArt(PIXEL).studio.sizeFor(USUAL, null)).toEqual(USUAL);
  });

  it("keeps enough pixels in a low room to tell what is shown", () => {
    const { height } = pixelArt(PIXEL).studio.sizeFor(USUAL, { width: 90, height: 60 });
    expect(height).toBe(60);
    expect(pixelArt(PIXEL).studio.sizeFor(USUAL, { width: 1, height: 1 })).toEqual({ width: 1, height: 1 });
  });
});
