import { mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { AiJobs, AiRequest } from "../../../../admin/ai/aiJobs.ts";
import type { Blender } from "../../../../admin/blender/blender.ts";
import { steered } from "../../../../admin/editor/grids.ts";
import type { JsonObject } from "../../../../admin/editor/json.ts";
import { FAMILIES, FAMILIES_COLLECTION, HUMAN_FAMILY, familyOf } from "../../../../admin/lootingHell/fighters/drawn/bodyFamilies.ts";
import { APPEARANCE, DRAWN_RECIPE, FAMILY, drawnDesign, drawnOrder } from "../../../../admin/lootingHell/fighters/drawn/drawnDesign.ts";
import { drawnPrompts, steeredPrompt } from "../../../../admin/lootingHell/fighters/drawn/drawnPrompts.ts";
import { fighterGrid } from "../../../../admin/lootingHell/fighters/fighterGrid.ts";
import { drawnFighters, fighterMaker } from "../../../../admin/lootingHell/fighters/fighterMaker.ts";

const DESIGN = drawnDesign();
const GRID = fighterGrid(DESIGN);
const HUMAN = { id: HUMAN_FAMILY, name: "Human", model: "", cloth: "loose", words: { pose: "standing upright", back: "its back; no face", limbs: "Arms as the clay's", face: "Its mouth is closed", avoid: "fists, open mouth" } };
const DOG = { id: "dog", name: "Dog", model: "families/dog/body.glb", cloth: "tight", words: { pose: "on all four legs", back: "its tail", limbs: "Legs as the clay's", face: "", avoid: "people" } };
const MATRIARCH = { id: "leader", name: "Matriarch", look: { body: "stout-woman" }, [FAMILY]: HUMAN_FAMILY, [APPEARANCE]: "a stout matriarch in a red dress." };
const HOUND = { id: "hound", name: "Hound", look: { body: "" }, [FAMILY]: "dog", [APPEARANCE]: "a lean war hound with a spiked collar" };
const MOB = { id: "mob", name: "The mob", palette: ["#c4180f"], styleWords: ["ligne claire comic", "flat bright colours"], seed: 901, recruits: [MATRIARCH, HOUND] };
const content = (recruits: readonly object[] = MOB.recruits, art: object = {}) => new Map([["warbands", [{ ...MOB, ...art, recruits }]], [FAMILIES, [HUMAN, DOG]]]) as never;
const wanted = (recruits?: readonly object[], art?: object, type = "leader") => GRID.cellFrom(content(recruits, art), "mob", type);
const fromOf = (cell: unknown): JsonObject => (cell && typeof cell === "object" && "from" in cell ? (cell.from as JsonObject) : {});
const cannot = (cell: unknown): string => (cell && typeof cell === "object" && "cannot" in cell ? String(cell.cannot) : "");

let root: string;
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "drawn-"));
});
afterEach(() => rm(root, { recursive: true, force: true }));

describe("a drawn fighter type", () => {
  it("names its body family and says what it looks like, in plain view; a new one is a human with no appearance yet", () => {
    const fields = DESIGN.fighterFields.map((field) => [field.key, field.kind, field.advanced === true]);
    expect(fields).toEqual([
      [FAMILY, "ref", false],
      [APPEARANCE, "text", false],
    ]);
    expect(DESIGN.blank).toEqual({ [FAMILY]: HUMAN_FAMILY, [APPEARANCE]: "" });
    expect(DESIGN.collections).toEqual([FAMILIES_COLLECTION]);
    expect(DESIGN.notes).toBe(true);
  });

  it("can't be made without its family, its appearance, or, for a human, the body it is drawn over", () => {
    expect(cannot(wanted([{ ...MATRIARCH, [FAMILY]: "" }]))).not.toBe("");
    expect(cannot(wanted([{ ...MATRIARCH, [APPEARANCE]: "  " }]))).not.toBe("");
    expect(cannot(wanted([{ ...MATRIARCH, look: { body: "" } }]))).not.toBe("");
    expect(cannot(wanted([{ ...HOUND, look: { body: "" } }], {}, "hound"))).toBe("");
  });
});

describe("what a drawn fighter is made from", () => {
  it("is a human's own body from the editor's models, its loose cloth and the clips of every fighter on that body", () => {
    const order = drawnOrder(fromOf(wanted()));
    expect(fromOf(wanted())["recipe"]).toBe(DRAWN_RECIPE);
    expect(order.body).toEqual({ root: "models", path: "bodies/stout-woman.glb" });
    expect(order.looseCloth).toBe(true);
    expect(order.clips).toContain("stout-woman");
  });

  it("is another family's body from the sources, with that family's clips and tight cloth", () => {
    const order = drawnOrder(fromOf(wanted(undefined, {}, "hound")));
    expect(order.body).toEqual({ root: "sources", path: DOG.model });
    expect(order.looseCloth).toBe(false);
    expect(order.clips).toContain("dog");
    expect(order.clips).not.toBe(drawnOrder(fromOf(wanted())).clips);
  });

  it("draws the appearance in the family's pose, keeping out what the family says", () => {
    const { prompts } = drawnOrder(fromOf(wanted()));
    expect(prompts.concept).toContain("a stout matriarch in a red dress,");
    expect(prompts.concept).toContain(HUMAN.words.pose);
    expect(prompts.views).toContain(HUMAN.words.back);
    expect(prompts.views).toContain(HUMAN.words.limbs);
    expect(prompts.repaint).toContain("a stout matriarch in a red dress");
    for (const avoid of [prompts.conceptAvoid, prompts.viewsAvoid, prompts.repaintAvoid]) expect(avoid).toContain(HUMAN.words.avoid);
  });

  it("draws every fighter in one style without ink, whatever the warband's art is drawn in, since the drawings end up on the model", () => {
    const { prompts } = drawnOrder(fromOf(wanted()));
    for (const prompt of [prompts.concept, prompts.views, prompts.repaint]) expect(prompt).not.toContain("ligne claire");
    for (const avoid of [prompts.conceptAvoid, prompts.viewsAvoid, prompts.repaintAvoid]) expect(avoid).toContain("ink outlines");
    expect(drawnOrder(fromOf(wanted(undefined, { styleWords: [] }))).prompts).toEqual(prompts);
  });

  it("draws the family's face in every picture, whatever the appearance says, and none where the family gives none", () => {
    const prompts = drawnPrompts("a rioter with a shouting face", HUMAN.words);
    for (const prompt of [prompts.concept, prompts.views, prompts.repaint]) expect(prompt).toContain(HUMAN.words.face);
    const dog = drawnPrompts("a snarling hound", DOG.words);
    expect(dog.concept).not.toMatch(/\.\s*\./);
  });

  it("changes, showing the fighter out of date, when its appearance, family or seed changes, but not with the warband's style words", () => {
    const plain = fromOf(wanted());
    expect(fromOf(wanted([{ ...MATRIARCH, [APPEARANCE]: "a thin matriarch" }]))).not.toEqual(plain);
    expect(fromOf(wanted(undefined, { styleWords: ["gouache"] }))).toEqual(plain);
    expect(fromOf(wanted(undefined, { seed: 7 }))).not.toEqual(plain);
    expect(fromOf(wanted())).toEqual(plain);
  });

  it("puts a note on what to change first among a prompt's wishes, and leaves the prompt alone without one", () => {
    expect(steeredPrompt("Draw her.", "")).toBe("Draw her.");
    expect(steeredPrompt("Draw her.", " more rust. ")).toBe("Draw her. Above all: more rust.");
  });
});

describe("a body family's record", () => {
  it("reads its body, how its cloth hangs, and its words, with nothing missing", () => {
    expect(familyOf(DOG)).toEqual({ id: "dog", model: DOG.model, looseCloth: false, words: DOG.words });
    expect(familyOf({ id: "bare" })).toEqual({ id: "bare", model: "", looseCloth: false, words: { pose: "", back: "", limbs: "", face: "", avoid: "" } });
    expect(FAMILIES_COLLECTION.schema.fields.filter((field) => field.advanced !== true).map((field) => field.key)).toEqual(["name"]);
  });
});

/** AI that makes a file of the kind asked for, noting each job. */
function fakeAi(): AiJobs & { readonly asked: AiRequest[] } {
  const asked: AiRequest[] = [];
  return {
    asked,
    async run(request, folder) {
      asked.push(request);
      const made = join(folder, request.kind.startsWith("mesh.") ? "made.glb" : "made.png");
      await writeFile(made, `${request.kind} ${request.key}`);
      return request.todos.map(() => ({ files: [made], output: null, seed: 1 }));
    },
  };
}

/** Blender that runs nothing: it notes each script and its arguments and writes what the script would (clay views' pictures, a folder of views, else the last argument). */
function fakeBlender(): Blender & { readonly ran: string[]; readonly given: Map<string, readonly string[]> } {
  const ran: string[] = [];
  const given = new Map<string, readonly string[]>();
  return {
    ran,
    given,
    async run(script, args) {
      const name = basename(script);
      const call = name === "clay_views.py" ? `${name}:${args[1] ?? ""}` : name;
      ran.push(call);
      given.set(call, args);
      const out = args.at(-1) ?? "";
      if (name === "clay_views.py") {
        for (const file of [`${out}.png`, ...[0, 1, 2, 3].map((index) => `${out}-${index}.png`)]) await writeFile(file, name);
      } else if (name === "prepare_views.py") {
        await mkdir(out, { recursive: true });
        for (const file of ["view0.png", "view1.png", "view2.png", "view3.png", "views.png"]) await writeFile(join(out, file), file);
      } else {
        await writeFile(out, name);
      }
    },
  };
}

describe("making a drawn fighter", () => {
  const setUp = async () => {
    const ai = fakeAi();
    const blender = fakeBlender();
    const folders = { pipeline: join(root, "pipeline"), contentRoot: root, sources: join(root, "sources") };
    const shared = join(root, "fighters");
    await mkdir(shared);
    const places = { folder: join(root, "cell"), steps: join(root, "steps"), shared };
    return { ai, blender, places, maker: fighterMaker(folders, [drawnFighters(folders, blender, ai)]) };
  };

  it("draws it, makes it 3D from its four views, cleans, repaints and rigs it, keeping a picture of each step", async () => {
    const { ai, blender, places, maker } = await setUp();
    await maker.make({ row: "mob", column: "leader", from: fromOf(wanted()) }, places, () => undefined);
    expect(ai.asked.map((request) => request.kind)).toEqual(["image.generate", "image.edit", "mesh.reconstruct", "image.edit"]);
    expect(ai.asked.map((request) => request.todos[0]?.files?.length ?? 0)).toEqual([0, 2, 4, 2]);
    expect(blender.ran).toEqual(["clay_views.py:guide", "prepare_views.py", "clean_figure.py", "clay_views.py:clay", "paint_figure.py", "family_clips.py", "rig_figure.py", "render_preview.py"]);
    expect(blender.given.get("prepare_views.py")).toContain(blender.given.get("clay_views.py:guide")?.at(-1));
    expect(await readdir(places.shared)).toEqual([drawnOrder(fromOf(wanted())).clips]);
    expect((await readdir(places.folder)).sort()).toEqual(["fighter.glb", "preview.png"]);
    expect((await readdir(places.steps)).map((file) => file.replace(/\..*$/, "")).sort()).toEqual(["1-concept", "2-views", "3-model", "4-clean", "5-paint", "6-rig"]);
  });

  it("made again, keeps its concept art and asks AI's other jobs under the same keys, and makes the shared clips only once", async () => {
    const { ai, blender, places, maker } = await setUp();
    const order = { row: "mob", column: "leader", from: fromOf(wanted()) };
    await maker.make(order, places, () => undefined);
    const keys = ai.asked.map((request) => request.key);
    ai.asked.length = 0;
    blender.ran.length = 0;
    await maker.make(order, places, () => undefined);
    expect(ai.asked.map((request) => request.key)).toEqual(keys.slice(1));
    expect(blender.ran).not.toContain("family_clips.py");
  });

  it("draws another try anew, and a note on what to change into every picture AI draws", async () => {
    const { ai, places, maker } = await setUp();
    const from = fromOf(wanted());
    await maker.make({ row: "mob", column: "leader", from }, places, () => undefined);
    const plain = ai.asked.map((request) => request.todos[0]?.input as JsonObject);
    ai.asked.length = 0;
    await maker.make({ row: "mob", column: "leader", from: steered(from, { note: "a bigger apron", variation: 2 }) }, places, () => undefined);
    const tried = ai.asked.map((request) => request.todos[0]?.input as JsonObject);
    expect(tried[0]?.["seed"]).not.toBe(plain[0]?.["seed"]);
    for (const index of [0, 1, 3]) expect(tried[index]?.["prompt"]).toEqual(expect.stringContaining("a bigger apron"));
    expect(tried[2]).toEqual(plain[2]);
  });
});
