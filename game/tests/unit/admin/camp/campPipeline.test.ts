import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { AiJobs, AiRequest, AiResult } from "../../../../admin/ai/aiJobs.ts";
import type { JsonObject } from "../../../../admin/editor/json.ts";
import { CLUTTER_KEY, FIRE_COLUMN, GROUND_COLUMN, MODELLED_CAMP, PAINTED_CAMP, campGrid } from "../../../../admin/lootingHell/camp/campDesign.ts";
import type { CampBuildings } from "../../../../admin/lootingHell/camp/campDesign.ts";
import { themeCampBuildings } from "../../../../admin/lootingHell/camp/campBuildings.ts";
import { CAMPS_FOLDER, PIECE_FILES, campMaker, modelledRecipe, paintedRecipe } from "../../../../admin/lootingHell/camp/campMaker.ts";
import type { CampRecipe } from "../../../../admin/lootingHell/camp/campMaker.ts";
import { drawn } from "../../../../admin/lootingHell/uiKit/picture.ts";
import { SHARP_PICTURE_FILES } from "../../../../admin/lootingHell/uiKit/sharpPictureFiles.ts";
import { HORSESHOE_PLANNER, layoutOf } from "../../../../src/presentation/camp/campPlan.ts";
import { LOOTING_HELL } from "../../../../src/themes/lootingHell/lootingHellTheme.ts";

const BUILDINGS = themeCampBuildings(LOOTING_HELL);
const IDS = BUILDINGS("any").map((building) => building.id);
const content = (warbands: readonly JsonObject[]) => new Map<string, readonly JsonObject[]>([["warbands", warbands]]);
const MOB = { id: "mob", name: "Mad Meg's mob", tagline: "Loot Hell.", campLook: "carts", [CLUTTER_KEY]: ["Stolen cart", "Barrels", "stolen cart ", ""], conceptArt: "warbands/mob/lineup.jpg", styleWords: ["gouache"], seed: 3 };
const PLAIN = { id: "plain", conceptArt: null, [CLUTTER_KEY]: ["Pike rack"] };
const CLUTTER = ["clutter-stolen-cart", "clutter-barrels"];

describe("the camp grids", () => {
  const painted = campGrid(PAINTED_CAMP, BUILDINGS, HORSESHOE_PLANNER);
  const modelled = campGrid(MODELLED_CAMP, BUILDINGS, HORSESHOE_PLANNER);

  it("show a row per warband, on its page, and a column for the ground, the fire, each thing of clutter and each building", () => {
    const snapshot = content([MOB, PLAIN]);
    expect(painted.rowsOnRecords?.collection).toBe("warbands");
    expect(painted.rows(snapshot)).toEqual([{ id: "mob", label: "Mad Meg's mob" }, { id: "plain", label: "plain" }]);
    expect(painted.columns(snapshot).map((column) => column.id)).toEqual([GROUND_COLUMN, FIRE_COLUMN, ...CLUTTER, "clutter-pike-rack", ...IDS]);
    expect(painted.columns(snapshot).find((column) => column.id === "clutter-stolen-cart")?.label).toBe("Stolen cart");
    expect(modelled.columns(snapshot).map((column) => column.id)).toEqual(IDS);
    expect(modelled.cellModels).toBe(true);
  });

  it("give each warband's camp the shared buildings and its own, not another band's", () => {
    const ids = (warband: string) => BUILDINGS(warband).map((building) => building.id);
    expect(ids("mad-megs-mob")).toEqual(expect.arrayContaining([...IDS, "gaping-jaw"]));
    expect(ids("mad-megs-mob")).not.toContain("drill-yard");
    expect(ids("landsknechts")).toEqual(expect.arrayContaining([...IDS, "drill-yard"]));
    expect(ids("landsknechts")).not.toContain("gaping-jaw");
  });

  it("make each piece from the warband's own words and its art style, with the camp's plan for the ground", () => {
    const snapshot = content([MOB]);
    const ground = painted.cellFrom(snapshot, "mob", GROUND_COLUMN);
    expect(ground).toEqual({
      from: {
        recipe: PAINTED_CAMP.recipe,
        style: { conceptArt: "warbands/mob/lineup.jpg", styleWords: ["gouache"], seed: 3 },
        owner: { name: "Mad Meg's mob", tagline: "Loot Hell.", look: "carts" },
        piece: { kind: "ground", layout: JSON.parse(JSON.stringify(layoutOf(HORSESHOE_PLANNER.plan(IDS)))) },
      },
    });
    expect(painted.cellFrom(snapshot, "mob", FIRE_COLUMN)).toMatchObject({ from: { piece: { kind: "fire" } } });
    expect(painted.cellFrom(snapshot, "mob", "clutter-barrels")).toMatchObject({ from: { piece: { kind: "clutter", id: "clutter-barrels", name: "Barrels" } } });
    const [first] = BUILDINGS("mob");
    expect(modelled.cellFrom(snapshot, "mob", first?.id ?? "")).toMatchObject({ from: { recipe: MODELLED_CAMP.recipe, piece: { kind: "building", ...first } } });
  });

  it("can't make a camp before the warband has its concept art, and has no cell where the design makes no such piece", () => {
    const snapshot = content([MOB, PLAIN]);
    expect(painted.cellFrom(snapshot, "plain", GROUND_COLUMN)).toHaveProperty("cannot");
    expect(painted.cellFrom(snapshot, "nobody", GROUND_COLUMN)).toHaveProperty("cannot");
    expect(modelled.cellFrom(snapshot, "mob", GROUND_COLUMN)).toBeNull();
    expect(modelled.cellFrom(snapshot, "mob", FIRE_COLUMN)).toBeNull();
    expect(modelled.cellFrom(snapshot, "mob", "clutter-barrels")).toBeNull();
    // Each warband's camp has only its own clutter.
    expect(painted.cellFrom(snapshot, "mob", "clutter-pike-rack")).toBeNull();
    expect(painted.cellFrom(snapshot, "mob", "no-such-building")).toBeNull();
    expect(painted.cellFrom(content([{ id: "mob", conceptArt: "warbands/mob/lineup.jpg" }]), "mob", GROUND_COLUMN)).toMatchObject({ from: { owner: { name: "mob", tagline: "", look: "" }, style: { styleWords: [], seed: 0 } } });
  });
});

/** AI that paints a red house on white for every picture and makes a model file for every mesh. */
class PaintingAi implements AiJobs {
  readonly asked: AiRequest[] = [];
  run(request: AiRequest, folder: string): Promise<readonly AiResult[]> {
    this.asked.push(request);
    return this.make(request, folder);
  }
  private async make(request: AiRequest, folder: string): Promise<readonly AiResult[]> {
    if (request.kind === "mesh.generate") {
      await writeFile(join(folder, "1.glb"), "glb");
      return [{ files: [join(folder, "1.glb")], output: null, seed: 1 }];
    }
    const house = drawn(64, 64, (x, y) => (x > 16 && x < 48 && y > 10 && y < 54 ? [200, 30, 20, 255] : [255, 255, 255, 255]));
    await SHARP_PICTURE_FILES.write(join(folder, "1.png"), house);
    return [{ files: [join(folder, "1.png")], output: null, seed: 1 }];
  }
}

let root: string;
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "camp-maker-"));
});
afterEach(() => rm(root, { recursive: true, force: true }));

const fromOf = (recipe: string, piece: JsonObject) => ({ recipe, style: { conceptArt: "warbands/mob/art.jpg", styleWords: ["ink", ""], seed: 2 }, owner: { name: "Mob" }, piece });
const BUILDING = { kind: "building", id: "gaping-jaw", name: "The Gaping Jaw", kindName: "Gate" };

describe("the camp maker", () => {
  const folders = () => ({ contentRoot: root, sources: join(root, "sources") });
  const places = () => ({ folder: join(root, "piece"), steps: join(root, "steps"), shared: root });

  it("paints a building, cuts it out and leaves its picture with where its foot stands, keeping a picture of each step", async () => {
    const ai = new PaintingAi();
    const maker = campMaker(PAINTED_CAMP, folders(), paintedRecipe(PAINTED_CAMP, ai, SHARP_PICTURE_FILES), SHARP_PICTURE_FILES);
    expect(maker.folder).toBe(join(root, CAMPS_FOLDER, "painted"));
    expect(maker.model).toBeUndefined();
    const lines: string[] = [];
    await maker.make({ row: "mob", column: "gaping-jaw", from: fromOf(PAINTED_CAMP.recipe, BUILDING) }, places(), (line) => lines.push(line));
    expect(lines).toEqual(["Step 1 of 3: guide", "Step 2 of 3: paint", "Step 3 of 3: cut-out"]);
    expect((await readdir(join(root, "steps"))).sort()).toEqual(["1-guide.png", "2-paint.png", "3-cut-out.png"]);
    expect((await readdir(join(root, "piece"))).sort()).toEqual([PIECE_FILES.picture, PIECE_FILES.note].sort());
    const note = JSON.parse(await readFile(join(root, "piece", PIECE_FILES.note), "utf8")) as Record<string, number>;
    expect(note["width"]).toBeGreaterThan(30);
    expect(note["footY"]).toBeGreaterThan(0.8);
    expect(ai.asked[0]?.todos[0]?.files?.[1]).toBe(join(root, "sources", "warbands", "mob", "art.jpg"));
  });

  it("paints a try that wasn't right with its note, and from a seed of its own", async () => {
    const ai = new PaintingAi();
    const maker = campMaker(PAINTED_CAMP, folders(), paintedRecipe(PAINTED_CAMP, ai, SHARP_PICTURE_FILES), SHARP_PICTURE_FILES);
    const plain = fromOf(PAINTED_CAMP.recipe, BUILDING);
    await maker.make({ row: "mob", column: "gaping-jaw", from: plain }, places(), () => undefined);
    await maker.make({ row: "mob", column: "gaping-jaw", from: { ...plain, steer: { note: "no grass under it", variation: 2 } } }, places(), () => undefined);
    const [first, steered] = ai.asked.map((request) => request.todos[0]?.input as { prompt: string; seed: number });
    expect(first?.prompt).not.toContain("no grass under it");
    expect(steered?.prompt).toContain("no grass under it");
    expect(steered?.seed).not.toBe(first?.seed);
  });

  it("paints the fire and a thing of clutter alone and cuts them out, noting which is clutter", async () => {
    const maker = campMaker(PAINTED_CAMP, folders(), paintedRecipe(PAINTED_CAMP, new PaintingAi(), SHARP_PICTURE_FILES), SHARP_PICTURE_FILES);
    const noted = async (piece: JsonObject) => {
      const lines: string[] = [];
      await maker.make({ row: "mob", column: "x", from: fromOf(PAINTED_CAMP.recipe, piece) }, places(), (line) => lines.push(line));
      expect(lines.at(-1)).toBe("Step 3 of 3: cut-out");
      return JSON.parse(await readFile(join(root, "piece", PIECE_FILES.note), "utf8")) as Record<string, unknown>;
    };
    const fire = await noted({ kind: "fire" });
    expect(fire["kind"]).toBeUndefined();
    expect(fire["footY"]).toBeGreaterThan(0.8);
    expect(await noted({ kind: "clutter", id: "clutter-barrels", name: "Barrels" })).toMatchObject({ kind: "clutter", footY: expect.any(Number) });
    await expect(noted({ kind: "clutter", id: "", name: "Barrels" })).rejects.toThrow();
  });

  it("paints the ground over its layout and notes the layout it was painted over", async () => {
    const layout = layoutOf(HORSESHOE_PLANNER.plan(["gaping-jaw"]));
    const maker = campMaker(PAINTED_CAMP, folders(), paintedRecipe(PAINTED_CAMP, new PaintingAi(), SHARP_PICTURE_FILES), SHARP_PICTURE_FILES);
    const lines: string[] = [];
    await maker.make({ row: "mob", column: GROUND_COLUMN, from: fromOf(PAINTED_CAMP.recipe, { kind: "ground", layout: JSON.parse(JSON.stringify(layout)) }) }, places(), (line) => lines.push(line));
    expect(lines.filter((line) => line.startsWith("Step"))).toEqual(["Step 1 of 2: guide", "Step 2 of 2: paint"]);
    expect(JSON.parse(await readFile(join(root, "piece", PIECE_FILES.note), "utf8"))).toEqual({ layout });
  });

  it("paints one ground for a band's camp, whichever buildings stand on it", () => {
    const snapshot = content([MOB]);
    const ground = (buildings: CampBuildings) => campGrid(PAINTED_CAMP, buildings, HORSESHOE_PLANNER).cellFrom(snapshot, "mob", GROUND_COLUMN);
    expect(ground(() => BUILDINGS("mob").slice(0, 1))).toEqual(ground(BUILDINGS));
  });

  it("makes a building's 3D model from its cut-out picture and cleans it in Blender", async () => {
    const ai = new PaintingAi();
    const blender = { run: (_script: string, args: readonly string[]) => writeFile(args.at(-1) ?? "", "cleaned") };
    const maker = campMaker(MODELLED_CAMP, folders(), modelledRecipe(MODELLED_CAMP, ai, SHARP_PICTURE_FILES, blender, "/scripts"), SHARP_PICTURE_FILES);
    expect(maker.folder).toBe(join(root, CAMPS_FOLDER, "models"));
    expect(maker.model).toBe(PIECE_FILES.model);
    await maker.make({ row: "mob", column: "gaping-jaw", from: fromOf(MODELLED_CAMP.recipe, BUILDING) }, places(), () => undefined);
    expect(await readFile(join(root, "piece", PIECE_FILES.model), "utf8")).toBe("cleaned");
    expect(ai.asked.map((request) => request.kind)).toEqual(["image.edit", "mesh.generate"]);
    expect(modelledRecipe(MODELLED_CAMP, ai, SHARP_PICTURE_FILES, blender, "/scripts").steps({ kind: "ground", layout: layoutOf(HORSESHOE_PLANNER.plan([])) })).toEqual([]);
  });

  it("refuses a piece made another way, or one it can't read, and fails when the steps leave nothing to write", async () => {
    const recipe = paintedRecipe(PAINTED_CAMP, new PaintingAi(), SHARP_PICTURE_FILES);
    const maker = campMaker(PAINTED_CAMP, folders(), recipe, SHARP_PICTURE_FILES);
    const make = (from: unknown) => maker.make({ row: "mob", column: "x", from: from as JsonObject }, places(), () => undefined);
    await expect(make(fromOf(MODELLED_CAMP.recipe, BUILDING))).rejects.toThrow();
    await expect(make(null)).rejects.toThrow();
    await expect(make(fromOf(PAINTED_CAMP.recipe, { kind: "ground" }))).rejects.toThrow();
    await expect(make(fromOf(PAINTED_CAMP.recipe, { kind: "building", id: "x" }))).rejects.toThrow();
    await expect(make({ ...fromOf(PAINTED_CAMP.recipe, BUILDING), style: null, owner: null })).resolves.toBeUndefined();
    const empty: CampRecipe = { ...recipe, steps: () => [] };
    await expect(campMaker(PAINTED_CAMP, folders(), empty, SHARP_PICTURE_FILES).make({ row: "mob", column: "x", from: fromOf(PAINTED_CAMP.recipe, BUILDING) }, places(), () => undefined)).rejects.toThrow();
    const modelled = modelledRecipe(MODELLED_CAMP, new PaintingAi(), SHARP_PICTURE_FILES, { run: () => Promise.resolve() }, "/scripts");
    await expect(campMaker(MODELLED_CAMP, folders(), { ...modelled, steps: () => [] }, SHARP_PICTURE_FILES).make({ row: "mob", column: "x", from: fromOf(MODELLED_CAMP.recipe, BUILDING) }, places(), () => undefined)).rejects.toThrow();
  });
});
