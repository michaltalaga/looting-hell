import { describe, expect, it } from "vitest";
import { idOf } from "../../../admin/editor/json.ts";
import type { JsonObject } from "../../../admin/editor/json.ts";
import { lootingHellContent } from "../../../admin/lootingHell/content.ts";
import { drawnDesign } from "../../../admin/lootingHell/fighters/drawn/drawnDesign.ts";
import { figureScene, modelScene } from "../../../admin/lootingHell/looks/scenes.ts";
import type { Describe } from "../../../admin/lootingHell/looks/scenes.ts";
import { MODELS } from "../../../admin/lootingHell/models.ts";
import { figuresIn } from "../../../admin/lootingHell/wardrobe/figures.ts";
import { FALLS } from "../../../src/presentation/battle/babylon/falls.ts";
import { standardRuleset } from "../../../src/rules/standard/standardRuleset.ts";
import { FilesView, clipsOf, gamePixels, gameRecords } from "./gameFiles.ts";

/** What everything that fights can do, whatever body it has. */
const EVERYONES = ["idle", "walk", "run", "attack", "hit", "death"];
/** What everyone dressed does besides: now and then as they stand about, and to fall otherwise than those beside them. */
const BESIDES = ["idle-shift", "idle-look", ...FALLS];

const lootingHell = lootingHellContent(standardRuleset(), { problems: () => [] }, drawnDesign(), []);
const records = await gameRecords(lootingHell);

/** Each of these records with the figures it is shown as, in every version, as an AI drew it too; in pixel art, only where the game's model shows it as it is now. */
function shown(all: readonly JsonObject[], scene: Describe) {
  return all.map((record) => {
    const id = idOf(record);
    const { figures, pixelArt, drawn } = scene(record, new FilesView("models", id, records), gamePixels());
    const inPixels = pixelArt?.();
    return { id, figures, pixelArt: inPixels && inPixels.making === undefined ? inPixels.figures : [], drawn: drawn?.().figures ?? [] };
  });
}

describe("the moves a page can show", () => {
  const models = MODELS.given ?? [];

  it("are at least a run, a hit and all else that everyone does for each model to be dressed", () => {
    const dressable = shown(models.filter(({ bodies }) => bodies !== undefined), modelScene);
    expect(dressable.length).toBeGreaterThan(0);
    for (const { id, figures } of dressable) for (const { moves = [] } of figures) expect(moves.map((move) => move.id), id).toEqual(expect.arrayContaining(EVERYONES));
  });

  it("are the same for each creature, in every version, and each has its button", () => {
    const creatures = shown(models.filter(({ bodies }) => bodies === undefined), modelScene);
    expect(creatures.length).toBeGreaterThan(0);
    for (const { id, figures, pixelArt } of creatures) {
      for (const { model, moves = [] } of [...figures, ...pixelArt]) {
        const clips = clipsOf(model);
        const buttons = moves.map(({ clip }) => clip);
        expect(clips, `${id}: ${model}`).toEqual(expect.arrayContaining(EVERYONES));
        expect(clips.filter((clip) => !buttons.includes(clip)), `${id}: ${model}`).toEqual([]);
      }
    }
  });

  it("are the same for a dressed figure in pixel art, and as an AI drew it, as in full quality", () => {
    const figures = shown(figuresIn(records).map(({ figure }) => figure), figureScene).filter(({ pixelArt }) => pixelArt.length > 0);
    expect(figures.length).toBeGreaterThan(0);
    for (const { id, figures: [figure], pixelArt, drawn } of figures) {
      const moves = figure?.moves?.map((move) => move.id) ?? [];
      expect(moves, id).toEqual(expect.arrayContaining([...EVERYONES, ...BESIDES, "dodge", "knockback", "get-up"]));
      for (const { model } of [...pixelArt, ...drawn]) expect(clipsOf(model).sort(), id).toEqual([...moves].sort());
    }
  });
});
