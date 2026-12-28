// @vitest-environment jsdom
import { NullEngine } from "@babylonjs/core";
import { describe, expect, it } from "vitest";
import { hexesOver } from "../../../src/composition/battlefieldProviders";
import type { LookSources, Setting3D } from "../../../src/composition/boardLooks";
import { boardLookIn, boardLooks } from "../../../src/composition/boardLooks";
import { stillAir } from "../../../src/presentation/battle/babylon/atmosphere/boardAtmosphere";
import { BabylonCanvas } from "../../../src/presentation/battle/babylon/babylonCanvas";
import type { PixelBoard } from "../../../src/presentation/battle/babylon/pixel/pixelBoard";
import type { PixelLens } from "../../../src/presentation/battle/babylon/pixel/pixelLens";
import { FLAT } from "../../../src/presentation/battle/babylon/pixel/pixelLens";
import { slabGround } from "../../../src/presentation/battle/babylon/slabGround";
import { modelPath } from "../../../src/presentation/battle/modelCatalogue";
import type { BattleStage } from "../../../src/presentation/battle/stage/battleStage";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { PIXEL_SETTING } from "../support/boardLooks";
import { isServed } from "../support/publicFiles";

/** Only models that have been made can be found, as in the game. */
const modelUrl: LookSources["modelUrl"] = (collection, id) => (isServed(modelPath(collection, id)) ? modelPath(collection, id) : null);
const SOURCES: LookSources = { read: () => Promise.reject(new Error("no such file")), modelUrl };
const setting: Setting3D = { ground: slabGround(hexesOver), atmosphere: stillAir };
const CHOICES = { setting, pixelSetting: PIXEL_SETTING };
const looks = boardLooks(SOURCES, { ...CHOICES });

/** An engine with a canvas on the page, as a stage needs. */
function engineOnPage(): NullEngine {
  const engine = new NullEngine();
  const canvas = document.createElement("canvas");
  engine.getRenderingCanvas = () => canvas;
  return engine;
}

describe("the hex battle's looks", () => {
  it("are the smooth 3D first, then pixel art in two sizes, each with a picture", () => {
    expect(looks.map((look) => look.id)).toEqual(["3d", "pixel-2", "pixel-3"]);
    for (const look of looks) expect(look.picture, look.id).toContain(`/${look.id}.webp`);
  });

  it("say how wide the squares of their picture are, the smooth one none, so that what lies over the board is drawn in the same", () => {
    expect(boardLooks(SOURCES, { ...CHOICES, drawnSetting: setting }).map(({ id, squares }) => [id, squares])).toEqual([["3d", undefined], ["pixel-2", 2], ["pixel-3", 3], ["drawn", 2]]);
  });

  it("see depth with perspective, as the camp does, unless a page asks for parallel rays", () => {
    const holdsStill = (lens?: PixelLens) => {
      const engine = engineOnPage();
      const stage = boardLookIn(boardLooks(SOURCES, { ...CHOICES, lens }), { id: "pixel-3" }).stage(new BabylonCanvas(engine)) as BattleStage;
      const seen = (stage["engine"] as PixelBoard).canvas.camera["lens"].holdsStill;
      stage.dispose();
      engine.dispose();
      return seen;
    };
    expect(holdsStill()).toBe(false);
    expect(holdsStill(FLAT)).toBe(true);
  });

  it("each make a stage of their own", () => {
    for (const look of looks) {
      const engine = engineOnPage();
      const stage = look.stage(new BabylonCanvas(engine));
      expect(stage.isReady, look.id).toBe(false);
      stage.dispose();
      engine.dispose();
    }
  });

  it("have something to draw every kind of fighter as: the pixel fighter made for it, or else its body, as the 3D look always does", () => {
    const [pixel, smooth] = [boardLookIn(looks, { id: "pixel-2" }), boardLookIn(looks, { id: "3d" })];
    for (const type of LOOTING_HELL.warbandTypes) {
      for (const recruit of type.recruits) {
        const order = { warbandTypeId: type.id, recruitId: recruit.id, figure: null, look: recruit.look ?? null, lastingInjuries: [], fitOf: () => null };
        const own = modelUrl("pixel-fighters", `${type.id}.${recruit.id}`);
        expect(pixel.figureOf(order)!.body, `${type.id} ${recruit.id}`).toBe(own ?? smooth.figureOf(order)!.body);
        expect(smooth.figureOf(order)!.body).toContain("bodies");
      }
    }
    expect(smooth.figureOf({ warbandTypeId: "mob", recruitId: "rioter", figure: null, look: null, lastingInjuries: [], fitOf: () => null })).toBeNull();
  });
});
