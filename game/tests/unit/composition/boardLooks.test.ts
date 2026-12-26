// @vitest-environment jsdom
import { existsSync } from "node:fs";
import { join } from "node:path";
import { NullEngine } from "@babylonjs/core";
import { describe, expect, it } from "vitest";
import type { LookSources, Setting3D } from "../../../src/composition/boardLooks";
import { boardLooks, PIXELS_FLAT, PIXELS_IN_PERSPECTIVE } from "../../../src/composition/boardLooks";
import { stillAir } from "../../../src/presentation/battle/babylon/atmosphere/boardAtmosphere";
import { slabGround } from "../../../src/presentation/battle/babylon/slabGround";
import { modelPath } from "../../../src/presentation/battle/modelCatalogue";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { HexSpace } from "../../../src/rules/battle/hexSpace";
import { fighterOf } from "../support/battleFixtures";

const inPublic = (path: string) => existsSync(join(import.meta.dirname, "../../../public", path));
/** Only models that have been made can be found, as in the game. */
const modelUrl: LookSources["modelUrl"] = (collection, id) => (inPublic(modelPath(collection, id)) ? modelPath(collection, id) : null);
const SOURCES: LookSources = { read: () => Promise.reject(new Error("no such file")), modelUrl };
const setting: Setting3D = { ground: slabGround((board) => new HexSpace(board)), atmosphere: stillAir };
const looks = boardLooks(SOURCES, { setting });
const bothWays = boardLooks(SOURCES, { setting, depths: [PIXELS_FLAT, PIXELS_IN_PERSPECTIVE] });

describe("the hex battle's looks", () => {
  it("are pixel art in three sizes and the smooth 3D, each with a picture", () => {
    expect(looks.map((look) => look.id)).toEqual(["pixel-2", "pixel-3", "pixel-4", "3d"]);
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

  it("have something to draw every kind of fighter as: the pixel fighter made for it, or else its body, as the 3D look always does", () => {
    const [pixel, smooth] = [looks[0]!, looks[3]!];
    for (const type of LOOTING_HELL.warbandTypes) {
      for (const recruit of type.recruits) {
        const order = { fighter: fighterOf("a", "south", { recruitId: recruit.id }), warbandTypeId: type.id, figure: null, look: recruit.look ?? null, fitOf: () => null };
        const own = modelUrl("pixel-fighters", `${type.id}.${recruit.id}`);
        expect(pixel.figureOf(order)!.body, `${type.id} ${recruit.id}`).toBe(own ?? smooth.figureOf(order)!.body);
        expect(smooth.figureOf(order)!.body).toContain("bodies");
      }
    }
    expect(smooth.figureOf({ fighter: fighterOf("a", "south"), warbandTypeId: "mob", figure: null, look: null, fitOf: () => null })).toBeNull();
  });
});
