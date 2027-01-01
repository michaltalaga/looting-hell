import { existsSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { idOf } from "../../../admin/editor/json.ts";
import { menuTree } from "../../../admin/editor/menu.ts";
import type { MenuLeaf, MenuNode } from "../../../admin/editor/menu.ts";
import { lootingHellContent } from "../../../admin/lootingHell/content.ts";
import { drawnDesign } from "../../../admin/lootingHell/fighters/drawn/drawnDesign.ts";
import { bandScene, campScene, figureScene, injuryScene, lootScene, modelScene, partScene, propScene, villagerScene } from "../../../admin/lootingHell/looks/scenes.ts";
import type { Describe, Scene } from "../../../admin/lootingHell/looks/scenes.ts";
import { wardrobeModel } from "../../../admin/lootingHell/wardrobe/figure.ts";
import { BODIES } from "../../../admin/lootingHell/wardrobe/bodies.ts";
import type { Figure } from "../../../admin/stage/figure.ts";
import { DRAWN_FIGURES, GAME_LOOKS } from "../../../src/composition/gameLooks.ts";
import { standardRuleset } from "../../../src/rules/standard/standardRuleset.ts";
import { fileAt } from "../support/publicFiles.ts";
import { FilesView, MODELS, gamePixels, gameRecords } from "./gameFiles.ts";
import { piecesFor } from "./wearable.ts";

/** How each collection with models of its own shows a record. */
const SCENES: Readonly<Record<string, Describe>> = { models: modelScene, injuries: injuryScene, warbands: bandScene, villagers: villagerScene, parts: partScene, props: propScene, loot: lootScene, camp: campScene };

/** The models no page of the editor shows, on purpose. Anything else in the game's models folder must be on one. */
const NOT_SHOWN: Readonly<Record<string, RegExp>> = {
  "moves, with nothing to see": /(^|\/)(clips(-\w+)?|moves\/[\w-]+)\.glb$/,
  "the first fighters' bodies, clothes and gear, drawn only for a fighter type without a dressed figure": /^(bodies|fighters|parts)\//,
  "the first pixel fighters": /^pixel-fighters\//,
  "the chest a battle's loot went into, before it was sold in the camp": /^camp\/war-chest\.glb$/,
  "the skeletons made whole, before there was one to dress": /^trial\/((sculpted\/)?skeleton(-swordsman)?|creatures\/\w+\/(nailed-skeleton|held\/notched-sword))\.glb$/,
  "mouths by themselves, seen only as icons: whoever bites with one has it on its own model": /^trial\/creatures\/pixel\/held\/(jaws|maw)\.glb$/,
  "models of the style before the grim one, which only the trial battle still fields": /^trial\/(sculpted\/)?(dog|peasant-woman|three-armed-man|worm)\.glb$/,
  "the doors of the older gate of Hell, put away in the editor since the gate is broken down by the band": /^props\/(fallen|leant)-door\.glb$/,
  "the board missions hung on before they were nailed to the gate of Hell, put away in the editor": /^camp\/mission-board\.glb$/,
  "a dressed figure's pieces melted into one for the battle: the editor shows them put together": /^trial\/dressed\/smooth\//,
  "pixel art cut down from a figure, where a sculpted one took its place": /^trial\/dressed\/pixel\//,
};

const modelsOf = (figures: readonly Figure[]) => figures.flatMap(({ model, worn = [], attached = [] }) => [model, ...worn.map((piece) => piece.model), ...attached.map((part) => part.model)]);
/** All that a scene shows, in every look it is offered in. */
const allOf = ({ figures, alsoAs = {} }: Scene) => modelsOf([figures, ...Object.values(alsoAs).map((asked) => asked().figures)].flat());
/** What a scene draws in the looks the game has: a piece sculpted for pixel art alone has no model of its own for another look. */
const drawnOf = ({ figures, alsoAs = {} }: Scene) => modelsOf(DRAWN_FIGURES.flatMap((set) => alsoAs[set]?.().figures ?? figures));
const leavesOf = (nodes: readonly MenuNode[]): MenuLeaf[] => nodes.flatMap((node) => (node.kind === "leaf" ? [node] : leavesOf(node.nodes)));

/** The models that the pages the menu leads to show, by what is asked of each scene, and those of the foes' figures, whose pages are in no menu until it is settled where foes are composed. */
async function modelsOnPages(of: (scene: Scene) => readonly string[]): Promise<readonly string[]> {
  const content = lootingHellContent(standardRuleset(), { problems: () => [] }, drawnDesign(), []);
  const records = await gameRecords(content);
  const onPages = leavesOf(menuTree({ content, records, grids: [], isUnsaved: () => false })).flatMap(({ place }) => {
    if (place.kind !== "record") return [];
    const record = records.get(place.collection)?.find((candidate) => candidate["id"] === place.id);
    const scene = record && SCENES[place.collection]?.(record, new FilesView(place.collection, place.id, records), gamePixels());
    return scene ? of(scene) : [];
  });
  const foes = (records.get("figures") ?? []).flatMap((figure) => of(figureScene(figure, new FilesView("figures", idOf(figure), records), gamePixels())));
  return [...onPages, ...foes];
}

describe("the editor's pages", () => {
  it("show every model the game has, but for those named here as left out, so a new one can't be forgotten", async () => {
    const shown = new Set([...(await modelsOnPages(allOf)), ...BODIES.flatMap((body) => piecesFor(body).map((piece) => wardrobeModel(body.id, piece)))]);
    const all = readdirSync(MODELS, { recursive: true, encoding: "utf8" }).filter((file) => file.endsWith(".glb")).map((file) => file.replaceAll("\\", "/"));
    expect(all.length).toBeGreaterThan(0);
    expect(all.filter((file) => !shown.has(`/models/${file}`) && !Object.values(NOT_SHOWN).some((pattern) => pattern.test(file)))).toEqual([]);
  });

  it("offer each of the looks that the game's options have, so a new one can't be forgotten", async () => {
    const records = await gameRecords(lootingHellContent(standardRuleset(), { problems: () => [] }, drawnDesign(), []));
    const offered = new Set((records.get("warbands") ?? []).flatMap((warband) => Object.keys(bandScene(warband, new FilesView("warbands", idOf(warband), records), gamePixels()).alsoAs ?? {})));
    expect([...offered]).toEqual(expect.arrayContaining(GAME_LOOKS.map(({ figures }) => figures)));
  });

  it("show only models there are", async () => {
    const drawn = new Set(await modelsOnPages(drawnOf));
    expect(drawn.size).toBeGreaterThan(0);
    expect([...drawn].filter((url) => !existsSync(fileAt(url)))).toEqual([]);
  });
});
