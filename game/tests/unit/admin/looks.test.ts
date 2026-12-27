import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { AiJobs, AiRequest, AiResult } from "../../../admin/ai/aiJobs.ts";
import type { Blender } from "../../../admin/blender/blender.ts";
import { chosenBlender, userCacheFolder } from "../../../admin/blender/chosenBlender.ts";
import type { BlenderChoice } from "../../../admin/blender/chosenBlender.ts";
import { PythonBlender } from "../../../admin/blender/pythonBlender.ts";
import type { Json, JsonObject } from "../../../admin/editor/json.ts";
import type { Field } from "../../../admin/editor/schema.ts";
import { BODIES, bodySpec } from "../../../admin/lootingHell/looks/bodies.ts";
import { BLANK_LOOK, lookFigure, lookProblems } from "../../../admin/lootingHell/looks/look.ts";
import { lootingHellMakers, MODELS_FOLDER } from "../../../admin/lootingHell/looks/makers.ts";
import { CLEAR, FOR_BATTLE } from "../../../admin/lootingHell/looks/pixelFigures.ts";
import { PART_PLACES, PARTS } from "../../../admin/lootingHell/looks/parts.ts";
import { HEADLESS } from "../../../src/presentation/battle/fighterFigure.ts";
import type { ModelUrl } from "../../../src/presentation/battle/modelCatalogue.ts";

const numberFields = BODIES.schema.fields.filter((field): field is Extract<Field, { kind: "number" }> => field.kind === "number");
/** A slider that moves one of MPFB's macros, from 0 up, and one that moves a pair of targets, either way from 0. */
const macroSlider = numberFields.find((field) => field.min === 0)!;
const targetSlider = numberFields.find((field) => (field.min ?? 0) < 0)!;

describe("a body's sliders", () => {
  it("give MPFB its macros as fractions, and the targets that each way of a slider moves", () => {
    const spec = (value: number) => bodySpec({ id: "brute", [macroSlider.key]: 30, [targetSlider.key]: value }) as JsonObject;
    const shorter = spec(-50);
    const longer = spec(50);
    expect(shorter["name"]).toBe("brute");
    expect(Object.values(shorter["macros"] as JsonObject)).toEqual([0.3]);
    expect(Object.values(shorter["targets"] as JsonObject).length).toBeGreaterThan(0);
    expect(new Set(Object.values(shorter["targets"] as JsonObject))).toEqual(new Set([0.5]));
    expect(Object.keys(longer["targets"] as JsonObject)).not.toEqual(Object.keys(shorter["targets"] as JsonObject));
    expect(spec(0)["targets"]).toEqual({});
  });

  it("start a new body in the middle of each macro and at nothing on each target", () => {
    const blank = BODIES.schema.blank([{ id: "man" }], "Man");
    expect(blank["id"]).toBe("man-2");
    expect(blank[macroSlider.key]).toBe(((macroSlider.min ?? 0) + (macroSlider.max ?? 0)) / 2);
    expect(blank[targetSlider.key]).toBe(0);
  });

  it("are what the body's model is made from", () => {
    expect(BODIES.made?.madeFrom({ id: "brute", [macroSlider.key]: 10 })).toEqual({ from: bodySpec({ id: "brute", [macroSlider.key]: 10 }) });
  });
});

describe("a part", () => {
  it("is made from its shape, and can't be made before it has one", () => {
    expect(PARTS.made?.madeFrom({ id: "pike", shape: "halberd" })).toEqual({ from: { shape: "halberd" } });
    expect(PARTS.made?.madeFrom(PARTS.schema.blank([], "Pike"))).toHaveProperty("cannot");
  });
});

const handBones = PART_PLACES.find((place) => place.id === "hand")!.bones;
const headBones = PART_PLACES.find((place) => place.id === "head")!.bones;
const modelUrl: ModelUrl = (collection, id) => (id.startsWith("unmade") ? null : `/${collection}/${id}.glb`);
const look = (changes: JsonObject): JsonObject => ({ ...BLANK_LOOK, body: "man", ...changes });

describe("a fighter type's look on the stage", () => {
  it("can't be shown before its body is chosen and made", () => {
    expect(lookFigure(look({ body: "" }), "Hag", modelUrl)).toHaveProperty("missing");
    expect(lookFigure(look({ body: "unmade" }), "Hag", modelUrl)).toHaveProperty("missing");
    expect(lookFigure(null, "Hag", modelUrl)).toHaveProperty("missing");
  });

  it("shows the body's own head, the clothes worn in their colours, and the skin's colour", () => {
    const figure = lookFigure(look({ skin: "#112233", clothes: { shirt: "#aa0000", skirt: null } }), "Hag", modelUrl);
    if ("missing" in figure) throw new Error(figure.missing);
    expect(figure.model).toBe("/bodies/man.glb");
    expect(figure.label).toBe("Hag");
    expect(figure.show).toEqual(expect.arrayContaining(["body", "head", "shirt"]));
    expect(figure.show).not.toContain("skirt");
    expect(figure.show).not.toContain("stump");
    expect(figure.tints).toMatchObject({ body: "#112233", shirt: "#aa0000" });
    expect(figure.attached).toEqual([]);
  });

  it("shows the skin under a layer of clothes only where that layer isn't worn, and never a part's simple copy", () => {
    const figure = lookFigure(look({ skin: "#112233", clothes: { shirt: "#aa0000", skirt: null } }), "Hag", modelUrl);
    if ("missing" in figure) throw new Error(figure.missing);
    expect(figure.show).toContain("body-under-skirt");
    expect(figure.show).not.toContain("body-under-shirt");
    expect(figure.show?.some((mesh) => mesh.startsWith("far-"))).toBe(false);
    expect(figure.tints).toMatchObject({ "body-under-skirt": "#112233" });
  });

  it("puts a head part in place of the body's head, or none at all on a headless fighter", () => {
    const fishHead = lookFigure(look({ head: "fish" }), "Deep one", modelUrl);
    const headless = lookFigure(look({ head: HEADLESS }), "Headless", modelUrl);
    if ("missing" in fishHead || "missing" in headless) throw new Error("not shown");
    for (const figure of [fishHead, headless]) {
      expect(figure.show).toContain("stump");
      expect(figure.show).not.toContain("head");
    }
    expect(fishHead.attached).toEqual([{ model: "/parts/fish.glb", bone: headBones[0] }]);
    expect(headless.attached).toEqual([]);
  });

  it("hangs each part at its own hand, and leaves out parts not made yet", () => {
    const figure = lookFigure(look({ rightHand: "halberd", leftHand: "knife", back: "unmade-drum" }), "Halberdier", modelUrl);
    if ("missing" in figure) throw new Error(figure.missing);
    expect(figure.attached?.map((part) => part.model)).toEqual(["/parts/halberd.glb", "/parts/knife.glb"]);
    const [right, left] = figure.attached!.map((part) => part.bone);
    expect(handBones).toContain(right);
    expect(handBones).toContain(left);
    expect(right).not.toBe(left);
  });
});

describe("the check of a look", () => {
  const content = new Map<string, JsonObject[]>([
    ["bodies", [{ id: "man" }]],
    ["parts", [{ id: "knife", place: "hand" }, { id: "beret", place: "hat" }, { id: "fish", place: "head" }]],
    ["garments", [{ id: "kirtle" }]],
  ]);

  it("accepts a look whose body and parts exist and go where they are put", () => {
    expect(lookProblems(look({ head: "fish", hat: "beret", rightHand: "knife" }), "Hag", content)).toEqual([]);
    expect(lookProblems(look({ head: HEADLESS, body: "" }), "Hag", content)).toEqual([]);
    expect(lookProblems(look({ garment: "kirtle" }), "Hag", content)).toEqual([]);
  });

  it("finds a body, a part or a garment that doesn't exist, and a part where it doesn't go", () => {
    expect(lookProblems(look({ body: "giant" }), "Hag", content)).toHaveLength(1);
    expect(lookProblems(look({ leftHand: "pike" }), "Hag", content)).toHaveLength(1);
    expect(lookProblems(look({ hat: "knife", rightHand: "beret" }), "Hag", content)).toHaveLength(2);
    expect(lookProblems(undefined, "Hag", content)).toHaveLength(1);
    expect(lookProblems(look({ garment: "toga" }), "Hag", content)).toHaveLength(1);
  });
});

/** A Blender that remembers what it was asked to run, and what the files it was given held then. */
class RecordingBlender implements Blender {
  readonly runs: { script: string; args: readonly string[]; spec: Json }[] = [];
  failing = false;

  async run(script: string, args: readonly string[], say: (line: string) => void): Promise<void> {
    const spec = args[0]?.endsWith(".json") ? (JSON.parse(await readFile(args[0], "utf8")) as Json) : null;
    this.runs.push({ script, args, spec });
    say("ran");
    if (this.failing) throw new Error("Blender failed");
  }
}

/** An AI that remembers what it was asked, and makes a GLB for each todo, or fails when told to. */
class RecordingAi implements AiJobs {
  readonly asked: AiRequest[] = [];
  failing: string | null = null;

  async run(request: AiRequest, folder: string): Promise<readonly AiResult[]> {
    this.asked.push(request);
    if (this.failing) return [{ failed: this.failing }];
    const file = join(folder, "1-1.glb");
    await writeFile(file, "glTF");
    return [{ files: [file], output: null, seed: 1 }];
  }
}

describe("Looting Hell's makers", () => {
  let folder: string;
  let blender: RecordingBlender;
  let ai: RecordingAi;
  const maker = (collection: string) => lootingHellMakers({ pipeline: join(folder, "pipeline"), contentRoot: join(folder, "game"), sources: join(folder, "sources"), pixelDrafts: join(folder, "drafts") }, blender, ai).find((candidate) => candidate.collection === collection)!;

  beforeEach(async () => {
    folder = await mkdtemp(join(tmpdir(), "makers-"));
    blender = new RecordingBlender();
    ai = new RecordingAi();
  });

  afterEach(() => rm(folder, { recursive: true, force: true }));

  it("put the models in the game's models folder", () => {
    for (const collection of ["bodies", "parts", "props"]) expect(maker(collection).folder).toBe(join(folder, "game", MODELS_FOLDER, collection));
  });

  it("make a dressed figure for pixel art from its outfit, in either manner, kept out of the game's models and apart from the other's", async () => {
    const [drafts, clearer] = [maker(FOR_BATTLE.drafts), maker(CLEAR.drafts)];
    for (const each of [drafts, clearer]) {
      expect(each.folder.startsWith(join(folder, "drafts"))).toBe(true);
      await each.make({ model: "/body.glb" }, join(folder, "hag.glb"), () => undefined);
    }
    expect(clearer.folder).not.toBe(drafts.folder);
    for (const { spec, args } of blender.runs) {
      expect(spec).toEqual({ model: "/body.glb" });
      expect(args.at(-1)).toBe(join(folder, "hag.glb"));
    }
    expect(blender.runs.map(({ args }) => args.includes("--clear"))).toEqual([false, true]);
  });

  it("make a body from its spec, handed to the script in a file that is gone afterwards", async () => {
    const out = join(folder, "brute.glb");
    const said: string[] = [];
    await maker("bodies").make({ name: "brute" }, out, (line) => said.push(line));
    expect(blender.runs).toHaveLength(1);
    expect(blender.runs[0]!.spec).toEqual({ name: "brute" });
    // The sources folder holds both what the body is dressed in and the clips it gets.
    expect(blender.runs[0]!.args[1]).toBe(join(folder, "pipeline", "sources"));
    expect(blender.runs[0]!.args.at(-1)).toBe(out);
    expect(existsSync(blender.runs[0]!.args[0]!)).toBe(false);
    expect(said).toEqual(["ran"]);
    blender.failing = true;
    await expect(maker("bodies").make({ name: "brute" }, out, () => {})).rejects.toThrow();
    expect(existsSync(blender.runs[1]!.args[0]!)).toBe(false);
  });

  it("make a part from its shape, and refuse one without a shape", async () => {
    const out = join(folder, "pike.glb");
    await maker("parts").make({ shape: "halberd" }, out, () => {});
    expect(blender.runs[0]!.args).toEqual(["halberd", out]);
    await expect(maker("parts").make({}, out, () => {})).rejects.toThrow();
    expect(blender.runs).toHaveLength(1);
  });

  it("make a prop from its shape at its size, and refuse one without either", async () => {
    const out = join(folder, "hut.glb");
    await maker("props").make({ shape: "house", size: { width: 6, depth: 5, height: 6.5 } }, out, () => {});
    expect(blender.runs[0]!.args).toEqual(["house", "6", "5", "6.5", out]);
    await expect(maker("props").make({ shape: "house", size: null }, out, () => {})).rejects.toThrow();
    await expect(maker("props").make({ size: { width: 1, depth: 1, height: 1 } }, out, () => {})).rejects.toThrow();
    expect(blender.runs).toHaveLength(1);
  });

  it("make a grim prop with the scenery's own script, at its size like any other", async () => {
    const out = join(folder, "hut.glb");
    await maker("props").make({ shape: "grim_cottage", size: { width: 5, depth: 4, height: 5 } }, out, () => {});
    await maker("props").make({ shape: "cottage", size: { width: 5, depth: 4, height: 5 } }, out, () => {});
    expect(blender.runs.map(({ script }) => script)).toEqual([join(folder, "pipeline", "scenery", "make.py"), join(folder, "pipeline", "blender", "make_prop.py")]);
    expect(blender.runs[0]!.args).toEqual(["grim_cottage", "5", "4", "5", out]);
  });

  it("clean up an imported model into a part as long as its length, and a prop as tall as its height", async () => {
    const out = join(folder, "made.glb");
    await maker("parts").make({ model: "parts/pike/pike-1a2b.glb", length: 2.5 }, out, () => {});
    await maker("props").make({ model: "props/hut/hut-3c4d.obj", size: { width: 6, depth: 5, height: 4 } }, out, () => {});
    expect(blender.runs.map((run) => basename(run.script))).toEqual(["clean_model.py", "clean_model.py"]);
    expect(blender.runs[0]!.args).toEqual([join(folder, "sources", "parts", "pike", "pike-1a2b.glb"), "part", "2.5", out]);
    expect(blender.runs[1]!.args).toEqual([join(folder, "sources", "props", "hut", "hut-3c4d.obj"), "prop", "4", out]);
  });

  it("refuse an imported model without its file, a path out of the sources, or a size", async () => {
    const out = join(folder, "made.glb");
    await expect(maker("parts").make({ model: "", length: 1 }, out, () => {})).rejects.toThrow();
    await expect(maker("parts").make({ model: "../../etc/passwd", length: 1 }, out, () => {})).rejects.toThrow();
    await expect(maker("parts").make({ model: "parts/pike/pike.glb", length: 0 }, out, () => {})).rejects.toThrow();
    await expect(maker("props").make({ model: "props/hut/hut.glb", size: { width: 1, depth: 1, height: 0 } }, out, () => {})).rejects.toThrow();
    expect(blender.runs).toHaveLength(0);
  });

  it("make a part from a picture: AI makes its 3D model once, kept beside it with a note, then cleaned to the part's length", async () => {
    const out = join(folder, "made.glb");
    await mkdir(join(folder, "sources", "parts", "pike"), { recursive: true });
    await writeFile(join(folder, "sources", "parts", "pike", "pike-1-1-ab12.png"), "png");
    await maker("parts").make({ picture: "parts/pike/pike-1-1-ab12.png", length: 2 }, out, () => {});
    const said: string[] = [];
    await maker("parts").make({ picture: "parts/pike/pike-1-1-ab12.png", length: 3 }, out, (line) => said.push(line));
    expect(ai.asked).toHaveLength(1);
    expect(ai.asked[0]).toMatchObject({ kind: "mesh.generate", todos: [{ files: [join(folder, "sources", "parts", "pike", "pike-1-1-ab12.png")] }] });
    const mesh = join(folder, "sources", "parts", "pike", "pike-1-1-ab12-mesh.glb");
    expect(blender.runs.map((run) => run.args)).toEqual([[mesh, "part", "2", out], [mesh, "part", "3", out]]);
    expect(said).not.toEqual([]);
    const notes = JSON.parse(await readFile(join(folder, "sources", "parts", "pike", "sources.json"), "utf8")) as Record<string, JsonObject>;
    expect(notes["pike-1-1-ab12-mesh.glb"]).toMatchObject({ from: "pike-1-1-ab12.png", model: ai.asked[0]!.model });
  });

  it("make a prop from a picture small and crisp, in the picture's own colours, as tall as its height", async () => {
    const out = join(folder, "made.glb");
    const picture = join(folder, "sources", "props", "idol", "idol.jpg");
    await mkdir(dirname(picture), { recursive: true });
    await writeFile(picture, "jpg");
    await maker("props").make({ picture: "props/idol/idol.jpg", size: { width: 1, depth: 1, height: 3 } }, out, () => {});
    expect(ai.asked[0]).toMatchObject({ kind: "mesh.generate", todos: [{ files: [picture] }] });
    const [run] = blender.runs;
    expect(basename(run!.script)).toBe("make_crisp_prop.py");
    expect(run!.args.slice(0, 3)).toEqual([join(folder, "sources", "props", "idol", "idol-mesh.glb"), picture, "3"]);
    expect(run!.args.at(-1)).toBe(out);
  });

  it("refuse a picture not kept, or one whose 3D model the AI couldn't make", async () => {
    const out = join(folder, "made.glb");
    await expect(maker("props").make({ picture: "props/hut/none.png", size: { width: 1, depth: 1, height: 2 } }, out, () => {})).rejects.toThrow();
    expect(ai.asked).toHaveLength(0);
    await mkdir(join(folder, "sources", "props", "hut"), { recursive: true });
    await writeFile(join(folder, "sources", "props", "hut", "hut.png"), "png");
    ai.failing = "no machine is on";
    await expect(maker("props").make({ picture: "props/hut/hut.png", size: { width: 1, depth: 1, height: 2 } }, out, () => {})).rejects.toThrow("no machine is on");
    expect(existsSync(join(folder, "sources", "props", "hut", "hut-mesh.glb"))).toBe(false);
    expect(blender.runs).toHaveLength(0);
  });
});

describe("the Blender the editor runs", () => {
  let tools: string;
  let fetched: string[];
  const choice = (env: Record<string, string>): BlenderChoice => ({
    env,
    platform: "linux",
    arch: "x64",
    toolsFolder: tools,
    release: { version: "9.9.9" },
    extension: { repository: "someone/extension", commit: "abc", folder: "src/ext", name: "ext" },
    packages: { requirements: "/pipeline/requirements.txt", installer: "/pipeline/install_packages.py" },
    fetch: (url) => {
      fetched.push(url);
      return Promise.reject(new Error("offline"));
    },
  });

  beforeEach(async () => {
    tools = await mkdtemp(join(tmpdir(), "tools-"));
    fetched = [];
  });

  afterEach(() => rm(tools, { recursive: true, force: true }));

  it("is a Python command with bpy when one is named", () => {
    expect(chosenBlender(choice({ ADMIN_BLENDER_COMMAND: "python3 -I" }))).toBeInstanceOf(PythonBlender);
  });

  it("is downloaded by default, and not when an installed one is named", async () => {
    await expect(chosenBlender(choice({})).run("script.py", [], () => {})).rejects.toThrow();
    expect(fetched.some((url) => url.includes("9.9.9"))).toBe(true);
    fetched = [];
    await expect(chosenBlender(choice({ BLENDER: "/opt/blender/blender" })).run("script.py", [], () => {})).rejects.toThrow();
    expect(fetched.length).toBeGreaterThan(0);
    expect(fetched.some((url) => url.includes("9.9.9"))).toBe(false);
  });

  it("keeps its downloads in the user's own cache", () => {
    expect(userCacheFolder({ LOCALAPPDATA: "/local", XDG_CACHE_HOME: "/xdg" }, "/home/anna", "game")).toBe(join("/local", "game"));
    expect(userCacheFolder({ XDG_CACHE_HOME: "/xdg" }, "/home/anna", "game")).toBe(join("/xdg", "game"));
    expect(userCacheFolder({}, "/home/anna", "game")).toBe(join("/home/anna", ".cache", "game"));
  });
});

describe("a new fighter type's look", () => {
  it("has a body from the start, as no page asks for one any more, and nothing missing", () => {
    expect(lookFigure(BLANK_LOOK, "New", modelUrl)).not.toHaveProperty("missing");
    expect(lookProblems(BLANK_LOOK, "New", new Map([["bodies", [{ id: "man" }]]]))).toEqual([]);
  });
});
