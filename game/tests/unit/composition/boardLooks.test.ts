// @vitest-environment jsdom
import { existsSync } from "node:fs";
import { join } from "node:path";
import { NullEngine } from "@babylonjs/core";
import { describe, expect, it } from "vitest";
import { trialLooks } from "../../../src/composition/composeTrial";
import type { LookSources } from "../../../src/composition/boardLooks";
import { boardLooks, FIRST_BOARD_LOOK, PIXELS_FLAT, PIXELS_IN_PERSPECTIVE } from "../../../src/composition/boardLooks";
import { modelPath } from "../../../src/presentation/battle/modelCatalogue";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import type { GridBattleStage } from "../../../src/presentation/battle/babylon/gridBattleStage";
import type { BoardLook } from "../../../src/presentation/battle/boardLook";
import { openingOnBand } from "../../../src/presentation/battle/tactics/openingView";
import { battleOf, boardOf, fighterOf, propOf } from "../support/battleFixtures";
import { withCubeTextures } from "../support/cubeTextures";

const SOURCES: LookSources = { read: () => Promise.reject(new Error("no such file")), modelUrl: (collection, id) => modelPath(collection, id), settings: { read: () => null, write: () => {} } };
const looks = boardLooks(SOURCES);
const bothWays = boardLooks(SOURCES, { depths: [PIXELS_FLAT, PIXELS_IN_PERSPECTIVE] });
const inPublic = (path: string) => existsSync(join(import.meta.dirname, "../../../public", path));

describe("the hex battle's looks", () => {
  it("are pixel art in three sizes and the smooth 3D, each with a picture, starting with a size of pixel", () => {
    expect(looks.map((look) => look.id)).toEqual(["pixel-2", "pixel-3", "pixel-4", "3d"]);
    expect(looks.some((look) => look.id === FIRST_BOARD_LOOK)).toBe(true);
    for (const look of looks) expect(inPublic(look.picture as string), look.id).toBe(true);
  });

  it("offer each size of pixel with perspective too, beside the one without, where a page asks for both", () => {
    expect(bothWays.map((look) => look.id)).toEqual(["pixel-2", "pixel-2-perspective", "pixel-3", "pixel-3-perspective", "pixel-4", "pixel-4-perspective", "3d"]);
    expect(new Set(bothWays.map((look) => look.name)).size).toBe(bothWays.length);
    for (const look of bothWays) expect(inPublic(look.picture as string), look.id).toBe(true);
  });

  it("each make a stage of their own", () => {
    for (const look of bothWays) {
      const engine = new NullEngine();
      const canvas = document.createElement("canvas");
      engine.getRenderingCanvas = () => canvas;
      const stage = look.stage(engine);
      expect(stage.isReady, look.id).toBe(false);
      stage.dispose();
      engine.dispose();
    }
  });

  it("have a pixel fighter made for every kind of fighter, and draw the 3D look with its body", () => {
    const [pixel, smooth] = [looks[0]!, looks[3]!];
    for (const type of LOOTING_HELL.warbandTypes) {
      for (const recruit of type.recruits) {
        const order = { fighter: fighterOf("a", "south", { recruitId: recruit.id }), warbandTypeId: type.id, look: recruit.look ?? null, fitOf: () => null };
        expect(inPublic(pixel.figureOf(order)!.body), `${type.id} ${recruit.id}`).toBe(true);
        expect(smooth.figureOf(order)!.body).toContain("bodies");
      }
    }
    expect(smooth.figureOf({ fighter: fighterOf("a", "south"), warbandTypeId: "mob", look: null, fitOf: () => null })).toBeNull();
  });
});

describe("the art style chosen in the skirmish", () => {
  const INKED: LookSources = { ...SOURCES, settings: { read: () => "cel-shaded", write: () => {} } };

  /** Whether the scenery on a look's 3D board has the style's ink round it. */
  async function isInked(looksThere: readonly BoardLook[]): Promise<boolean> {
    const engine = withCubeTextures(new NullEngine());
    const canvas = document.createElement("canvas");
    engine.getRenderingCanvas = () => canvas;
    const stage = looksThere.find((look) => look.id === "3d")!.stage(engine) as GridBattleStage;
    const props = [propOf("rock", { width: 1, depth: 1, height: 1 }, { shape: "rock" })];
    const board = boardOf({ pieces: [{ propId: "rock", at: { x: 5, z: 5 }, turn: 0 }] });
    const draw = () => stage.draw({ state: battleOf([], { board }), chosen: new Set(), props, sideIndex: () => 0, figureOf: () => null });
    draw();
    await stage.ready;
    draw();
    const inked = stage.scene.meshes.some((mesh) => mesh.renderOutline);
    stage.dispose();
    engine.dispose();
    return inked;
  }

  it("is worn by the hex battle's 3D, but not by the trial battle's, which shows its figures as made", async () => {
    expect(await isInked(boardLooks(INKED))).toBe(true);
    for (const looks of Object.values(trialLooks(INKED, openingOnBand(1280, 800)))) expect(await isInked(looks)).toBe(false);
  });
});
