import { existsSync, readdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { JsonObject } from "../../../admin/editor/json.ts";
import { menuTree } from "../../../admin/editor/menu.ts";
import type { MenuLeaf, MenuNode } from "../../../admin/editor/menu.ts";
import { readRecords } from "../../../admin/editor/server/contentFiles.ts";
import { lootingHellContent } from "../../../admin/lootingHell/content.ts";
import { lootingHellFiles } from "../../../admin/lootingHell/contentFiles.ts";
import { drawnDesign } from "../../../admin/lootingHell/fighters/drawn/drawnDesign.ts";
import { bandScene, campScene, creatureScene, figureScene, partScene, propScene } from "../../../admin/lootingHell/looks/scenes.ts";
import type { Describe } from "../../../admin/lootingHell/looks/scenes.ts";
import { wardrobeModel } from "../../../admin/lootingHell/wardrobe/figure.ts";
import { BUILDS, CLOTHES_SLOTS, HEAD_SLOTS } from "../../../admin/lootingHell/wardrobe/slots.ts";
import type { Figure } from "../../../admin/stage/figure.ts";
import { standardRuleset } from "../../../src/rules/standard/standardRuleset.ts";
import { FakeView } from "./fakePanelView.ts";

const GAME = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const MODELS = resolve(GAME, "public/models");

/** How each collection with models of its own shows a record. */
const SCENES: Readonly<Record<string, Describe>> = { figures: figureScene, creatures: creatureScene, warbands: bandScene, parts: partScene, props: propScene, camp: campScene };

/** The models no page of the editor shows, on purpose. Anything else in the game's models folder must be on one. */
const NOT_SHOWN: Readonly<Record<string, RegExp>> = {
  "moves, with nothing to see": /\/clips(-\w+)?\.glb$/,
  "the first fighters' bodies, clothes and gear, which the first skirmish still draws": /^(bodies|fighters|parts)\//,
  "the first pixel fighters": /^pixel-fighters\//,
  "a dressed figure's pieces melted into one for the battle: the editor shows them put together": /^trial\/dressed\/smooth\//,
  "pixel art cut down from a figure, where a sculpted one took its place": /^trial\/dressed\/pixel\//,
};

const modelsOf = (figures: readonly Figure[]) => figures.flatMap(({ model, worn = [], attached = [] }) => [model, ...worn.map((piece) => piece.model), ...attached.map((part) => part.model)]);
const leavesOf = (nodes: readonly MenuNode[]): MenuLeaf[] => nodes.flatMap((node) => (node.kind === "leaf" ? [node] : leavesOf(node.nodes)));

/** The editor on the game's own files, where every model in the models folder was made. */
class FilesView extends FakeView {
  override madeFileUrl(collection: string, recordId: string): string | null {
    return existsSync(resolve(MODELS, collection, `${recordId}.glb`)) ? `/models/${collection}/${recordId}.glb` : null;
  }
}

/** Every model that a page the menu leads to shows, in either version, and every piece the wardrobe offers. */
async function shownModels(): Promise<Set<string>> {
  const content = lootingHellContent(standardRuleset(), { problems: () => [] }, drawnDesign(), []);
  const files = new Map<string, JsonObject[]>(await Promise.all(lootingHellFiles(GAME).map(async (from) => [from.id, await readRecords(from)] as const)));
  const records = new Map<string, readonly JsonObject[]>(content.collections.map((collection) => [collection.id, collection.given ?? files.get(collection.id) ?? []]));
  const onPages = leavesOf(menuTree({ content, records, grids: [], isUnsaved: () => false })).flatMap(({ place }) => {
    if (place.kind !== "record") return [];
    const view = new FilesView(place.collection, place.id);
    view.records = new Map([...records].map(([id, some]) => [id, [...some]]));
    const record = records.get(place.collection)?.find((candidate) => candidate["id"] === place.id);
    const scene = record && SCENES[place.collection]?.(record, view);
    return scene ? modelsOf([...scene.figures, ...(scene.pixelArt ?? [])]) : [];
  });
  const choices = [...HEAD_SLOTS, ...CLOTHES_SLOTS].flatMap((slot) => slot.choices);
  const pieces = choices.flatMap((choice) => [...choice.pieces, ...Object.values(choice.instead ?? {})]);
  return new Set([...onPages, ...BUILDS.flatMap((build) => pieces.map((piece) => wardrobeModel(build.id, piece)))]);
}

describe("the editor's pages", () => {
  it("show every model the game has, but for those named here as left out, so a new one can't be forgotten", async () => {
    const shown = await shownModels();
    const all = readdirSync(MODELS, { recursive: true, encoding: "utf8" }).filter((file) => file.endsWith(".glb")).map((file) => file.replaceAll("\\", "/"));
    expect(all.length).toBeGreaterThan(0);
    expect(all.filter((file) => !shown.has(`/models/${file}`) && !Object.values(NOT_SHOWN).some((pattern) => pattern.test(file)))).toEqual([]);
  });

  it("show only models there are", async () => {
    const shown = await shownModels();
    expect([...shown].filter((url) => !existsSync(resolve(GAME, "public", url.slice(1))))).toEqual([]);
  });
});
