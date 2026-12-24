import { describe, expect, it } from "vitest";
import { idOf } from "../../../admin/editor/json.ts";
import { lootingHellContent } from "../../../admin/lootingHell/content.ts";
import { CREATURES } from "../../../admin/lootingHell/creatures.ts";
import { drawnDesign } from "../../../admin/lootingHell/fighters/drawn/drawnDesign.ts";
import { creatureScene, figureScene } from "../../../admin/lootingHell/looks/scenes.ts";
import type { Describe } from "../../../admin/lootingHell/looks/scenes.ts";
import { CREATURE_MOVES } from "../../../admin/lootingHell/wardrobe/handling.ts";
import { FIGURES } from "../../../admin/lootingHell/wardrobe/figures.ts";
import { standardRuleset } from "../../../src/rules/standard/standardRuleset.ts";
import { FilesView, clipsOf, gameRecords } from "./gameFiles.ts";

/** What everything that fights can do, whatever body it has. */
const EVERYONES = ["idle", "walk", "run", "attack", "hit", "death"];
/** Being made anew as figures the wardrobe dresses, whose library has every move. */
const NOT_YET = ["skeleton", "nailed-skeleton", "skeleton-swordsman"];

const lootingHell = lootingHellContent(standardRuleset(), { problems: () => [] }, drawnDesign(), []);
const records = await gameRecords(lootingHell);

/** Each of a collection's records with the figures its page shows, in every version. */
function shown(collection: string, scene: Describe) {
  return (records.get(collection) ?? []).map((record) => {
    const id = idOf(record);
    const { figures, pixelArt = [] } = scene(record, new FilesView(collection, id, records));
    return { id, figures, pixelArt };
  });
}

describe("the moves a page can show", () => {
  it("are at least a run, a hit and all else that everyone does for each creature, in every version, and each has its button", () => {
    const creatures = shown(CREATURES.id, creatureScene).filter(({ id }) => !NOT_YET.includes(id));
    expect(creatures.length).toBeGreaterThan(0);
    const buttons = CREATURE_MOVES.map(({ id }) => id);
    for (const { id, figures, pixelArt } of creatures) {
      for (const { model } of [...figures, ...pixelArt]) {
        const clips = clipsOf(model);
        expect(clips, `${id}: ${model}`).toEqual(expect.arrayContaining(EVERYONES));
        expect(clips.filter((clip) => !buttons.includes(clip)), `${id}: ${model}`).toEqual([]);
      }
    }
  });

  it("are the same for a dressed figure in pixel art as in full quality", () => {
    const figures = shown(FIGURES.id, figureScene).filter(({ pixelArt }) => pixelArt.length > 0);
    expect(figures.length).toBeGreaterThan(0);
    for (const { id, figures: [figure], pixelArt } of figures) {
      const moves = figure?.moves?.map((move) => move.id) ?? [];
      expect(moves, id).toEqual(expect.arrayContaining([...EVERYONES, "dodge", "knockback", "get-up"]));
      for (const { model } of pixelArt) expect(clipsOf(model).sort(), id).toEqual([...moves].sort());
    }
  });
});
