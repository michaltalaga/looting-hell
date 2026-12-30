import { describe, expect, it, vi } from "vitest";
import { lootingHellContent } from "../../../admin/lootingHell/content.ts";
import { drawnDesign } from "../../../admin/lootingHell/fighters/drawn/drawnDesign.ts";
import { modelScene } from "../../../admin/lootingHell/looks/scenes.ts";
import { FIGURE_SETS } from "../../../src/composition/figureSets.ts";
import { DRAWN_FIGURES } from "../../../src/composition/gameLooks.ts";
import { standardRuleset } from "../../../src/rules/standard/standardRuleset.ts";
import { FilesView, gamePixels, gameRecords } from "./gameFiles.ts";

const { NEWCOMER } = vi.hoisted(() => ({ NEWCOMER: "hellhound" }));

/** The game as it would be had this creature been sculpted for pixel art alone, as every new one is. */
vi.mock("../../../src/themes/lootingHell/figures/wholeModels.ts", async (importOriginal) => {
  const models = await importOriginal<typeof import("../../../src/themes/lootingHell/figures/wholeModels.ts")>();
  return { ...models, WHOLE_FOR_3D: Object.fromEntries(Object.entries(models.WHOLE_FOR_3D).filter(([id]) => id !== NEWCOMER)) };
});

describe("a creature sculpted for pixel art alone", () => {
  it("is drawn in the game, and shown on its page in the editor", async () => {
    expect(FIGURE_SETS.smooth(NEWCOMER)).toBeNull();
    for (const figures of DRAWN_FIGURES) expect(FIGURE_SETS[figures](NEWCOMER), figures).not.toBeNull();
    const records = await gameRecords(lootingHellContent(standardRuleset(), { problems: () => [] }, drawnDesign(), []));
    const { figures, notes } = modelScene({ id: NEWCOMER }, new FilesView("models", NEWCOMER, records), gamePixels());
    expect(figures.map(({ model }) => model)).toEqual([`/${FIGURE_SETS.pixel(NEWCOMER)!.body}`]);
    expect(notes).toEqual([]);
  });
});
