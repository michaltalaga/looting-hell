// @vitest-environment jsdom
import { InternalTexture, InternalTextureSource, NullEngine } from "@babylonjs/core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CampStudio } from "../../../../src/presentation/camp/babylon/campStudio";
import type { StudioCanvasFactory } from "../../../../src/presentation/camp/babylon/campStudio";
import { POSES } from "../../../../src/presentation/camp/road/poses";
import { tinyClips, tinyFigure, tinyPart } from "../../admin/stage/tinyModels";
import { building, LOOK } from "./campFixtures";

const engines: NullEngine[] = [];
const sizes: [number, number][] = [];
const makeCanvas: StudioCanvasFactory = (width, height) => {
  const engine = new NullEngine({ renderWidth: width, renderHeight: height, textureSize: 256, deterministicLockstep: false, lockstepMaxSteps: 1 });
  // Pictures made from numbers never become ready on an engine that draws nothing, and the studio waits for them.
  const ready = () => Object.assign(new InternalTexture(engine, InternalTextureSource.Raw, true), { isReady: true });
  engine.createRawTexture = ready;
  engine.createRawCubeTexture = ready;
  engines.push(engine);
  sizes.push([width, height]);
  return { engine, picture: () => `${engine.scenes[0]?.meshes.filter((mesh) => mesh.getTotalVertices() > 0).length ?? 0} meshes` };
};
const read = (url: string) => {
  if (url === LOOK.clips.woman) return Promise.resolve(tinyClips(Object.values(POSES).map(({ clip }) => clip)));
  if (url === "/missing-1.glb") return Promise.reject(new Error("no such model"));
  return Promise.resolve(url === "/figure.glb" ? tinyFigure() : tinyPart(1));
};

afterEach(() => {
  engines.length = 0;
  sizes.length = 0;
  vi.restoreAllMocks();
});

describe("the camp's studio", () => {
  it("takes a tall picture of a fighter and a wide one of a building, one at a time, and frees what drew it", async () => {
    const studio = new CampStudio(makeCanvas, read);
    const pictures = await Promise.all([studio.fighter(LOOK, "rioter", false), studio.fighter(LOOK, "rioter", true), studio.building(LOOK, building("smithy", 1))]);
    expect(pictures.every((picture) => /^[1-9]\d* meshes$/.test(picture ?? ""))).toBe(true);
    const [fighter, , smithy] = sizes;
    expect(fighter?.[1]).toBeGreaterThan(fighter?.[0] ?? 0);
    expect(smithy?.[0]).toBeGreaterThan(smithy?.[1] ?? 0);
    expect(engines.map((engine) => engine.isDisposed)).toEqual([true, true, true]);
  });

  it("takes none of a fighter with no figure", async () => {
    expect(await new CampStudio(makeCanvas, read).fighter(LOOK, "ghost", false)).toBeNull();
    expect(engines).toHaveLength(0);
  });

  it("goes on with the next picture after one that couldn't be taken", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const failing: StudioCanvasFactory = (width, height) => {
      if (engines.length > 0) return makeCanvas(width, height);
      engines.push(new NullEngine());
      throw new Error("no WebGL");
    };
    const studio = new CampStudio(failing, read);
    const [failed, taken] = await Promise.allSettled([studio.building(LOOK, building("smithy", 1)), studio.building(LOOK, building("healer", 1))]);
    expect(failed?.status).toBe("rejected");
    expect(taken?.status).toBe("fulfilled");
  });
});
