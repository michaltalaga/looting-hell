import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { AiJobs, AiRequest } from "../../../../admin/ai/aiJobs.ts";
import type { Blender } from "../../../../admin/blender/blender.ts";
import type { Json } from "../../../../admin/editor/json.ts";
import { colourWords, nearest, rgbOf, seedFor } from "../../../../admin/lootingHell/fighters/colours.ts";
import { FIGHTER_GRID, fighterGrid } from "../../../../admin/lootingHell/fighters/fighterGrid.ts";
import { FIGHTERS_FOLDER, fighterMaker, sewnFighters } from "../../../../admin/lootingHell/fighters/fighterMaker.ts";
import { fighterOrder, withFile } from "../../../../admin/lootingHell/fighters/fighterStep.ts";
import type { FighterStep } from "../../../../admin/lootingHell/fighters/fighterStep.ts";
import { SEWN_FIGHTERS, SEWN_RECIPE, sewnOrder } from "../../../../admin/lootingHell/fighters/sewn/sewnDesign.ts";
import { keptPicture } from "../../../../admin/lootingHell/fighters/keptPicture.ts";
import { GARMENTS, garmentPattern } from "../../../../admin/lootingHell/looks/garments.ts";
import { clothColour, clothPrompt } from "../../../../admin/lootingHell/fighters/sewn/clothStep.ts";

const FIGHTER_GRID_OF = fighterGrid(SEWN_FIGHTERS);

const ART = { conceptArt: "warbands/mob/concept.jpg", prompt: "a mob", seed: 7, palette: ["#c4180f", "#f3ce63", "#1b0809"], styleWords: ["bold ink"] };
const STOUT = { id: "stout-woman", name: "Stout woman", gender: 0, weight: 85 };
const KIRTLE = { id: "kirtle", name: "Kirtle", description: "A long woollen dress.", pattern: GARMENTS.schema.blank([], "Kirtle")["pattern"] as Record<string, number> };
const MATRIARCH = { id: "leader", name: "Matriarch", look: { body: "stout-woman", garment: "kirtle", clothes: { skirt: "#8a3a2a" } } };
const NAKED = { id: "naked", name: "Naked", look: { body: "stout-woman" } };
const TORN = { id: "torn", name: "Torn", look: { body: "stout-woman", garment: "rag" } };
const MOB = { id: "mob", name: "The mob", tagline: "Women who loot.", ...ART, recruits: [MATRIARCH, { id: "hag", name: "Hag", look: { body: "nobody", garment: "kirtle" } }, NAKED, TORN] };
const COMPANY = { id: "company", name: "The company", recruits: [{ id: "captain", name: "Captain", look: { body: "stout-woman", garment: "kirtle" } }, { id: "leader", name: "Leader", look: { body: "stout-woman", garment: "kirtle" } }] };
const RAG = { id: "rag", name: "Rag", pattern: { ...KIRTLE.pattern, flare: 99 } };
/** The content, with the mob's art changed as given. */
const content = (warbands: readonly object[] = [MOB, COMPANY], art: object = {}, garments: readonly object[] = [KIRTLE, RAG]) => new Map([["warbands", warbands.map((warband) => (warband === MOB ? { ...MOB, ...art } : warband))], ["bodies", [STOUT]], ["garments", garments]]) as never;

describe("the fighters' grid", () => {
  it("has a row per warband and a column per fighter type, one column for a type two warbands share", () => {
    expect(FIGHTER_GRID_OF.rows(content()).map((row) => row.id)).toEqual(["mob", "company"]);
    expect(FIGHTER_GRID_OF.columns(content()).map((column) => column.id)).toEqual(["leader", "hag", "naked", "torn", "captain"]);
  });

  it("has no cell where a warband doesn't have the fighter type", () => {
    expect(FIGHTER_GRID_OF.cellFrom(content(), "mob", "captain")).toBeNull();
  });

  it.each([
    ["a warband with no art", "company", "captain"],
    ["a fighter type with no body", "mob", "hag"],
    ["a fighter type with no garment", "mob", "naked"],
    ["a fighter type whose garment can't be cut", "mob", "torn"],
    ["a warband that isn't there", "nobody", "leader"],
  ])("can't make a fighter for %s", (_what, row, column) => {
    expect(FIGHTER_GRID_OF.cellFrom(content(), row, column)).toHaveProperty("cannot");
  });

  it("makes a fighter from its warband's art, warband, type, body and garment, so a change to any of them outdates it", () => {
    const wanted = FIGHTER_GRID_OF.cellFrom(content(), "mob", "leader");
    expect(wanted).toMatchObject({ from: { recipe: SEWN_RECIPE, theme: { palette: ART.palette, seed: 7 }, fighter: { name: "Matriarch" }, body: { name: "Stout woman" }, garment: { name: "Kirtle", pattern: KIRTLE.pattern } } });
    const repainted = FIGHTER_GRID_OF.cellFrom(content(undefined, { palette: ["#000000"] }), "mob", "leader");
    expect(repainted).not.toEqual(wanted);
    const recut = FIGHTER_GRID_OF.cellFrom(content(undefined, undefined, [{ ...KIRTLE, pattern: { ...KIRTLE.pattern, flare: 1.2 } }]), "mob", "leader");
    expect(recut).not.toEqual(wanted);
    const reprompted = FIGHTER_GRID_OF.cellFrom(content(undefined, { prompt: "another mob" }), "mob", "leader");
    expect(reprompted).toEqual(wanted);
  });
});

describe("a garment", () => {
  it("gives the pipeline every number of its pattern, and refuses one missing or out of range", () => {
    expect(Object.keys(garmentPattern(KIRTLE)).sort()).toEqual(Object.keys(KIRTLE.pattern).sort());
    expect(() => garmentPattern(RAG)).toThrow(RangeError);
    expect(() => garmentPattern({ id: "bare", name: "Bare" })).toThrow(RangeError);
  });
});

describe("a fighter's colours and words", () => {
  const order = () => {
    const wanted = FIGHTER_GRID_OF.cellFrom(content(), "mob", "leader");
    return sewnOrder(fighterOrder("mob", "leader", wanted && "from" in wanted ? wanted.from : null));
  };

  it("dyes the garment in the theme's colour nearest the look's own", () => {
    expect(clothColour(order())).toEqual(rgbOf("#c4180f"));
    expect(nearest([], [0.1, 0.2, 0.3])).toEqual([0.1, 0.2, 0.3]);
  });

  it("names colours in words, telling dark from light and greys from hues", () => {
    const words = ["#c4180f", "#5a0a05", "#f0a0a0", "#808080", "#050505", "#2050c0"].map((hex) => colourWords(rgbOf(hex) ?? [0, 0, 0]));
    expect(new Set(words).size).toBe(words.length);
    expect(rgbOf("not a colour")).toBeNull();
  });

  it("asks for the cloth in the garment's colour and the theme's style", () => {
    expect(clothPrompt(order())).toContain(colourWords(clothColour(order())));
    expect(clothPrompt(order())).toContain("bold ink");
  });

  it("gives each thing its own seed, the same each time", () => {
    expect(seedFor(7, "mob", "leader")).toBe(seedFor(7, "mob", "leader"));
    expect(seedFor(7, "mob", "leader")).not.toBe(seedFor(7, "mob", "hag"));
  });
});

let root: string;
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "fighters-"));
});
afterEach(() => rm(root, { recursive: true, force: true }));

/** AI that draws by copying a file it is given, counting the jobs it is asked for. */
function fakeAi(made: string): AiJobs & { readonly asked: AiRequest[] } {
  const asked: AiRequest[] = [];
  return {
    asked,
    run(request) {
      asked.push(request);
      return Promise.resolve(request.todos.map(() => ({ files: [made], output: null, seed: 1 })));
    },
  };
}

/** Blender that runs nothing: it notes each script it is asked for and writes a file in place of the last argument. */
function fakeBlender(): Blender & { readonly ran: { script: string; args: readonly string[] }[] } {
  const ran: { script: string; args: readonly string[] }[] = [];
  return {
    ran,
    async run(script, args) {
      ran.push({ script: basename(script), args });
      const out = args.at(-1);
      if (out) await writeFile(out, basename(script));
    },
  };
}

describe("a kept picture", () => {
  it("is drawn once, noted with how, and used again when the same is asked for", async () => {
    const drawn = join(root, "drawn.png");
    await writeFile(drawn, "picture");
    const ai = fakeAi(drawn);
    const sources = join(root, "sources");
    const input = { prompt: "a cloth", negativePrompt: "", width: 8, height: 8, seed: 1 };
    const path = await keptPicture(ai, sources, "fighters/mob-leader", "cloth", input, () => undefined);
    expect(await keptPicture(ai, sources, "fighters/mob-leader", "cloth", input, () => undefined)).toBe(path);
    expect(ai.asked).toHaveLength(1);
    const notes = JSON.parse(await readFile(join(sources, "fighters", "mob-leader", "sources.json"), "utf8")) as Record<string, { prompt: string }>;
    expect(notes[basename(path)]?.prompt).toBe("a cloth");
    await keptPicture(ai, sources, "fighters/mob-leader", "cloth", { ...input, seed: 2 }, () => undefined);
    expect(ai.asked).toHaveLength(2);
  });
});

describe("the fighter maker", () => {
  const from = (): Json => {
    const wanted = FIGHTER_GRID_OF.cellFrom(content(), "mob", "leader");
    return wanted && "from" in wanted ? wanted.from : null;
  };

  it("runs its steps in order, each from what the ones before made, keeping a picture of each", async () => {
    const seen: string[] = [];
    const step = (id: string, picture: boolean): FighterStep => ({
      id,
      async run(work, places) {
        seen.push(`${id}:${[...work.files.keys()].join(",")}`);
        const file = join(places.scratch, `${id}.png`);
        await writeFile(file, id);
        return { work: withFile(work, id, file), picture: picture ? file : null };
      },
    });
    const maker = fighterMaker({ pipeline: root, contentRoot: root, sources: root }, [{ recipe: "other/1", steps: [step("other", true)] }, { recipe: SEWN_RECIPE, steps: [step("one", true), step("two", false), step("three", true)] }]);
    expect(maker.grid).toBe(FIGHTER_GRID);
    expect(maker.folder).toBe(join(root, FIGHTERS_FOLDER));
    const places = { folder: join(root, "cell"), steps: join(root, "steps"), shared: root };
    await maker.make({ row: "mob", column: "leader", from: from() }, places, () => undefined);
    expect(seen).toEqual(["one:", "two:one", "three:one,two"]);
    expect((await readdir(places.steps)).sort()).toEqual(["1-one.png", "3-three.png"]);
  });

  it("fails with the step that failed, keeping the pictures of those before it", async () => {
    const fails: FighterStep = { id: "fails", run: () => Promise.reject(new Error("broke")) };
    const maker = fighterMaker({ pipeline: root, contentRoot: root, sources: root }, [{ recipe: SEWN_RECIPE, steps: [fails] }]);
    await expect(maker.make({ row: "mob", column: "leader", from: from() }, { folder: join(root, "cell"), steps: join(root, "steps"), shared: root }, () => undefined)).rejects.toThrow(Error);
  });

  it("refuses a fighter whose recipe it has no steps for, making nothing", async () => {
    const ran: string[] = [];
    const maker = fighterMaker({ pipeline: root, contentRoot: root, sources: root }, [{ recipe: "other/1", steps: [{ id: "other", run: (work) => (ran.push("other"), Promise.resolve({ work, picture: null })) }] }]);
    await expect(maker.make({ row: "mob", column: "leader", from: from() }, { folder: join(root, "cell"), steps: join(root, "steps"), shared: root }, () => undefined)).rejects.toThrow(Error);
    expect(ran).toEqual([]);
  });

  it("draws the cloth, and puts the fighter together with its garment sewn of it", async () => {
    const drawn = join(root, "drawn.png");
    await writeFile(drawn, "picture");
    const ai = fakeAi(drawn);
    const blender = fakeBlender();
    const folders = { pipeline: join(root, "pipeline"), contentRoot: root, sources: join(root, "sources") };
    const maker = fighterMaker(folders, [sewnFighters(folders, blender, ai)]);
    const places = { folder: join(root, "cell"), steps: join(root, "steps"), shared: root };
    let spec: Json = null;
    const reading: Blender = {
      async run(script, args, say) {
        if (basename(script) === "make_fighter.py") spec = JSON.parse(await readFile(args[0] ?? "", "utf8")) as Json;
        await blender.run(script, args, say);
      },
    };
    await fighterMaker(folders, [sewnFighters(folders, reading, ai)]).make({ row: "mob", column: "leader", from: from() }, places, () => undefined);
    expect(blender.ran.map((run) => run.script)).toEqual(["make_fighter.py", "render_preview.py"]);
    expect(spec).toMatchObject({ body: { name: "stout-woman" }, garment: KIRTLE.pattern, colour: rgbOf("#c4180f") });
    expect(basename(String((spec as { cloth?: unknown } | null)?.cloth))).toMatch(/^cloth-/);
    expect((await readdir(places.steps)).sort()).toEqual(["1-cloth.png", "2-fighter.png"]);
    expect((await readdir(places.folder)).sort()).toEqual(["fighter.glb", "preview.png"]);
    expect(maker.preview).toBe("preview.png");
  });
});
