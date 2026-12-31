import { describe, expect, it } from "vitest";
import type { JsonObject } from "../../../admin/editor/json.ts";
import { idOf } from "../../../admin/editor/json.ts";
import { lootingHellContent } from "../../../admin/lootingHell/content.ts";
import { drawnDesign } from "../../../admin/lootingHell/fighters/drawn/drawnDesign.ts";
import type { Describe } from "../../../admin/lootingHell/looks/scenes.ts";
import { figureScene, modelScene } from "../../../admin/lootingHell/looks/scenes.ts";
import { MODELS } from "../../../admin/lootingHell/models.ts";
import { bodyOf } from "../../../admin/lootingHell/wardrobe/bodies.ts";
import { figuresIn } from "../../../admin/lootingHell/wardrobe/figures.ts";
import { FALLS } from "../../../src/presentation/battle/crowd/falls.ts";
import { standardRuleset } from "../../../src/rules/standard/standardRuleset.ts";
import { clipsOf, FilesView, gamePixels, gameRecords } from "./gameFiles.ts";

/** What everything that fights can do, whatever body it has. */
const EVERYONES = ["idle", "walk", "run", "attack", "hit", "death"];
/** What everyone dressed does besides: now and then as they stand about, and to fall otherwise than those beside them. */
const BESIDES = ["idle-shift", "idle-look", ...FALLS];

const lootingHell = lootingHellContent(standardRuleset(), { problems: () => [] }, drawnDesign(), []);
const records = await gameRecords(lootingHell);

/** Each of these records with the figures it is shown as, at its best and in every other look it has models for; in pixel art, only where the game's model shows it as it is now. */
function shown(all: readonly JsonObject[], scene: Describe) {
  return all.map((record) => {
    const id = idOf(record);
    const { figures, alsoAs = {} } = scene(record, new FilesView("models", id, records), gamePixels());
    const others = Object.values(alsoAs).map((asked) => asked());
    return { id, figures, others: others.flatMap((other) => (other.making === undefined ? other.figures : [])) };
  });
}

describe("the moves a page can show", () => {
  const models = MODELS.given ?? [];

  it("are at least a run, a hit and all else that everyone does for each model to be dressed", () => {
    const dressable = shown(models.filter(({ bodies }) => bodies !== undefined), modelScene);
    expect(dressable.length).toBeGreaterThan(0);
    for (const { id, figures } of dressable) for (const { moves = [] } of figures) expect(moves.map((move) => move.id), id).toEqual(expect.arrayContaining(EVERYONES));
  });

  it("are in a model's files once each, or making them anew has left the old ones beside them", () => {
    const files = new Set(shown(models, modelScene).flatMap(({ figures }) => figures.map(({ model }) => model)));
    expect(files.size).toBeGreaterThan(0);
    for (const file of files) expect(clipsOf(file).filter((clip, index, all) => all.indexOf(clip) !== index), file).toEqual([]);
  });

  it("are the same for each creature, in every version, and each has its button", () => {
    const creatures = shown(models.filter(({ bodies }) => bodies === undefined), modelScene);
    expect(creatures.length).toBeGreaterThan(0);
    for (const { id, figures, others } of creatures) {
      for (const { model, moves = [] } of [...figures, ...others]) {
        const clips = clipsOf(model);
        const buttons = moves.map(({ clip }) => clip);
        expect(clips, `${id}: ${model}`).toEqual(expect.arrayContaining(EVERYONES));
        expect(clips.filter((clip) => !buttons.includes(clip)), `${id}: ${model}`).toEqual([]);
      }
    }
  });

  it("are the same for a dressed figure in every look as in full quality", () => {
    // A creature's model is made whole, and looked at above.
    const figures = shown(figuresIn(records).map(({ figure }) => figure).filter((figure) => !bodyOf(figure).whole), figureScene).filter(({ others }) => others.length > 0);
    expect(figures.length).toBeGreaterThan(0);
    for (const { id, figures: [figure], others } of figures) {
      const moves = figure?.moves?.map((move) => move.id) ?? [];
      expect(moves, id).toEqual(expect.arrayContaining([...EVERYONES, ...BESIDES, "dodge", "knockback", "get-up"]));
      for (const { model } of others) expect(clipsOf(model).sort(), id).toEqual([...moves].sort());
    }
  });
});
