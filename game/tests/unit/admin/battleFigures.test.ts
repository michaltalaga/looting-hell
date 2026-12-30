import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import type { Blender } from "../../../admin/blender/blender.ts";
import type { JsonObject } from "../../../admin/editor/json.ts";
import type { BattleFigure } from "../../../admin/lootingHell/wardrobe/battleFigures.ts";
import { FigureFiles } from "../../../admin/lootingHell/wardrobe/figureFiles.ts";
import { figureMaker } from "../../../admin/lootingHell/wardrobe/figureMaker.ts";
import { outfitJson } from "../../../admin/lootingHell/wardrobe/outfit.ts";
import { MADE_LOOKS } from "../../../src/themes/lootingHell/figures/dressedLooks.ts";
import { GAME } from "../support/publicFiles.ts";
import { scratchFolder } from "../support/scratchFolder.ts";

const WARBAND = "src/themes/lootingHell/content/warbands/mad-megs-mob.json";
const EQUIPMENT = "src/themes/lootingHell/content/equipment.json";
const LIST = "src/themes/lootingHell/figures/dressedFigures.json";
/** Where pictures of the camp's figures are kept for a look that has them made ahead, as ordinary 3D had. */
const PICTURES = "src/themes/lootingHell/campPictures/3d/trial/dressed/smooth";
const PICTURED = ["rioter", "rioter-wounded", "ringer"];
const PORTRAITS = "src/themes/lootingHell/portraits/trial/dressed";
const MODELS = "public/models/trial/dressed";
const MADE_FROM = `${MODELS}/sculpted/made.json`;

/** Files with a name and nothing in them, for every one of a folder of the game: only that they are there matters here. */
function emptyCopy(game: string, folder: string): void {
  for (const entry of readdirSync(join(GAME, folder), { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const path = join(game, entry.parentPath.slice(GAME.length), entry.name);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, "");
  }
}

describe("the game's models of its dressed figures", () => {
  let game: string;
  let files: FigureFiles;
  const inGame = (path: string) => join(game, path);
  const json = (path: string) => JSON.parse(readFileSync(inGame(path), "utf8")) as JsonObject;

  beforeEach(() => {
    game = scratchFolder();
    for (const folder of ["parts", "warbands", "villagers", "figures"]) cpSync(join(GAME, "src/themes/lootingHell/content", folder), join(game, "src/themes/lootingHell/content", folder), { recursive: true });
    for (const folder of ["public/models/parts", "public/models/wardrobe", MODELS, PORTRAITS]) emptyCopy(game, folder);
    mkdirSync(inGame(PICTURES), { recursive: true });
    for (const picture of PICTURED) writeFileSync(inGame(`${PICTURES}/${picture}.webp`), "");
    for (const file of [EQUIPMENT, LIST, MADE_FROM]) cpSync(join(GAME, file), join(game, file));
    files = new FigureFiles(game);
  });

  /** Changes what a fighter type wears in the warband's file. */
  function redress(change: (figure: { head: Record<string, unknown> }) => void, id = "rioter"): void {
    const warband = json(WARBAND) as { recruits: { id: string; figure: { head: Record<string, unknown> } }[] };
    change(warband.recruits.find((recruit) => recruit.id === id)!.figure);
    writeFileSync(inGame(WARBAND), JSON.stringify(warband));
  }

  /** A stand-in for the pipeline: writes a figure's models, and what they were made from, or fails for those it is told to. */
  function maker(failing: readonly string[] = []) {
    const made: string[] = [];
    const blender: Blender = {
      run: async (_script, [spec = "", folder = ""], say) => {
        const { id, outfit } = JSON.parse(readFileSync(spec, "utf8")) as BattleFigure;
        say("sculpting");
        if (failing.includes(id)) throw new Error("the clay cracked");
        made.push(id);
        for (const look of MADE_LOOKS) writeFileSync(join(folder, look, `${id}.glb`), `${id} as it is now`);
        writeFileSync(inGame(MADE_FROM), JSON.stringify({ ...json(MADE_FROM), [id]: outfitJson(outfit) }));
      },
    };
    const said: string[] = [];
    const run = () => figureMaker(files, blender, "make_one.py")((line) => said.push(line));
    return { made, said, run };
  }

  /** The models of what a figure of the list holds. */
  const heldBy = (id: string) => ((json(LIST)[id] as JsonObject)["sculpted"] as { held: { model: string }[] }).held.map(({ model }) => model);

  it("are listed for the game as its own list has them", async () => {
    expect(await files.writeList(await files.figures())).toEqual([]);
    expect(json(LIST)).toEqual(JSON.parse(readFileSync(join(GAME, LIST), "utf8")));
  });

  it("are held things too, of which pixel art draws its own copies", async () => {
    rmSync(inGame(LIST));
    await files.writeList(await files.figures());
    const held = heldBy("rioter");
    expect(held.length).toBeGreaterThan(0);
    for (const model of held) expect(model).toContain("/sculpted/held/");
  });

  it("are left as they are while every figure is dressed as its models are", async () => {
    const { made, said, run } = maker();
    await run();
    expect(made).toEqual([]);
    expect(said).toEqual([]);
    expect(existsSync(inGame(`${PICTURES}/rioter.webp`))).toBe(true);
  });

  it("are made again for a figure dressed otherwise, and for it alone, its old pictures gone", async () => {
    redress((figure) => (figure.head["hat"] = "hat-kettle"));
    const { made, said, run } = maker();
    await run();
    expect(made).toEqual(["rioter"]);
    expect(said).toHaveLength(1);
    expect(said[0]).toContain("Rioter");
    expect(readFileSync(inGame(`${MODELS}/sculpted/rioter.glb`), "utf8")).toContain("as it is now");
    expect(readdirSync(inGame(PICTURES)).filter((name) => name.startsWith("rioter"))).toEqual([]);
    expect(existsSync(inGame(`${PICTURES}/ringer.webp`))).toBe(true);
    const portraits = readdirSync(inGame(PORTRAITS), { recursive: true }).map(String);
    expect(portraits.filter((name) => name.includes("rioter"))).toEqual([]);
    expect(portraits).toContain(join("sculpted", "ringer.webp"));
    // Nothing of the making is left beside the models, and asked again there is nothing to do.
    expect(readdirSync(inGame(MODELS)).toSorted()).toEqual(readdirSync(join(GAME, MODELS)).toSorted());
    await run();
    expect(made).toEqual(["rioter"]);
  });

  it("are made for a figure that has none yet, which the game then finds in its list", async () => {
    const warband = json(WARBAND) as { recruits: { id: string; figure: JsonObject }[] };
    const rioter = warband.recruits.find(({ id }) => id === "rioter")!;
    warband.recruits.push({ ...rioter, id: "newcomer", figure: { ...rioter.figure, id: "newcomer" } });
    writeFileSync(inGame(WARBAND), JSON.stringify(warband));
    const { made, run } = maker();
    await run();
    expect(made).toEqual(["newcomer"]);
    expect(json(LIST)["newcomer"]).toMatchObject({ sculpted: { body: "models/trial/dressed/sculpted/newcomer.glb" } });
  });

  it("follow a change of weapon by the list alone, where the figure's moves stay the same", async () => {
    const [held] = heldBy("rioter");
    const warband = json(WARBAND) as { recruits: { id: string; equipment: string[] }[] };
    const rioter = warband.recruits.find(({ id }) => id === "rioter")!;
    rioter.equipment = ["ladle"];
    writeFileSync(inGame(WARBAND), JSON.stringify(warband));
    const { made, run } = maker();
    await run();
    expect(made).toEqual([]);
    expect(heldBy("rioter")[0]).not.toBe(held);
    expect(existsSync(inGame(`${PICTURES}/rioter.webp`))).toBe(false);
    // Nobody holds anything in a portrait.
    expect(existsSync(inGame(`${PORTRAITS}/sculpted/rioter.webp`))).toBe(true);
  });

  it("are all tried, one that fails told of by whose it is and left to be made the next time", async () => {
    for (const id of ["rioter", "ringer"]) redress((figure) => (figure.head["hat"] = "hat-kettle"), id);
    const broken = maker(["ringer"]);
    await expect(broken.run()).rejects.toThrow("the clay cracked");
    expect(broken.made).toEqual(["rioter"]);
    const mended = maker();
    await mended.run();
    expect(mended.made).toEqual(["ringer"]);
  });
});
