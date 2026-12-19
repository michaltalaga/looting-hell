import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Blender } from "../../../../admin/blender/blender.ts";
import type { Json, JsonObject } from "../../../../admin/editor/json.ts";
import { rgbOf } from "../../../../admin/lootingHell/fighters/colours.ts";
import { fighterGrid } from "../../../../admin/lootingHell/fighters/fighterGrid.ts";
import { fighterMaker, kitFighters } from "../../../../admin/lootingHell/fighters/fighterMaker.ts";
import type { CharacterKit } from "../../../../admin/lootingHell/fighters/kit/characterKit.ts";
import { kitBuild, kitFigureOf } from "../../../../admin/lootingHell/fighters/kit/kitBuild.ts";
import { NO_PIECE, OUTFIT, blankOutfit, kitClipsFile, kitDesign, kitRecipe, outfitField } from "../../../../admin/lootingHell/fighters/kit/kitDesign.ts";
import { variedFighter } from "../../../../admin/lootingHell/fighters/kit/kitVariation.ts";
import { QUATERNIUS_KIT } from "../../../../admin/lootingHell/fighters/kit/quaterniusKit.ts";
import { steered } from "../../../../admin/editor/grids.ts";

/** A kit of a few pieces: a top every fighter wears, a hat it may leave off, and hair. */
const KIT: CharacterKit = {
  id: "test",
  label: "Test",
  folder: "kits/test",
  bases: { female: "woman.gltf", male: "man.gltf" },
  slots: [
    { id: "top", label: "Top", options: [{ id: "smock", label: "Smock", models: { female: "f-smock.gltf", male: "m-smock.gltf" } }, { id: "coat", label: "Coat", models: { female: "f-coat.gltf", male: "m-coat.gltf" }, skin: "#6b4325" }] },
    { id: "hat", label: "Hat", none: "Bare head", options: [{ id: "hood", label: "Hood", models: { female: "f-hood.gltf", male: "m-hood.gltf" } }] },
    { id: "hair", label: "Hair", none: "Bald", hair: true, options: [{ id: "buns", label: "Buns", models: { female: "buns.gltf", male: "buns.gltf" } }] },
  ],
};
const DESIGN = kitDesign(KIT);
const GRID = fighterGrid(DESIGN);

const ART = { palette: ["#c4180f", "#f3ce63", "#1b0809"] };
const STOUT = { id: "stout", name: "Stout woman", gender: 0, weight: 85, height: 40 };
const outfit = (values: JsonObject = {}): JsonObject => ({ ...blankOutfit(KIT), ...values });
const LEADER = { id: "leader", name: "Matriarch", look: { body: "stout", skin: "#c89070" }, [OUTFIT]: outfit({ top: "coat", topColour: "#d02010", hat: "hood", hatColour: null, hair: "buns", hairColour: "#8f8a80" }) };
const BODILESS = { id: "ghost", name: "Ghost", look: { body: "" }, [OUTFIT]: outfit() };
const UNDRESSED = { id: "odd", name: "Odd", look: { body: "stout" }, [OUTFIT]: outfit({ top: "gone" }) };
const MOB = { id: "mob", name: "The mob", ...ART, recruits: [LEADER, BODILESS, UNDRESSED] };
/** The content, with every warband's art changed as given. */
const content = (art: object = {}, bodies: readonly object[] = [STOUT], warbands: readonly object[] = [MOB]) => new Map([["warbands", warbands.map((warband) => ({ ...warband, ...art }))], ["bodies", bodies]]) as never;
const fromOf = (wanted: unknown): JsonObject => (wanted && typeof wanted === "object" && "from" in wanted ? (wanted.from as JsonObject) : {});

describe("a fighter's build from its body", () => {
  it("is the base body's own for a body at the middle of every slider", () => {
    const build = kitBuild({});
    expect(build.height).toBe(1);
    expect(Object.values(build.girth).every((factor) => factor === 1)).toBe(true);
  });

  it("is taller, wider round the belly and thicker in the arms as the sliders rise, and shrinks with great age", () => {
    const middle = kitBuild({});
    const big = kitBuild({ height: 100, weight: 100, muscle: 100 });
    expect(big.height).toBeGreaterThan(middle.height);
    expect(big.girth["pelvis"]).toBeGreaterThan(1);
    expect(big.girth["upperarm_l"]).toBeGreaterThan(big.girth["calf_l"] ?? 1);
    expect(kitBuild({ weight: 0 }).girth["pelvis"]).toBeLessThan(1);
    expect(kitBuild({ age: 100 }).height).toBeLessThan(kitBuild({ age: 60 }).height);
  });

  it("picks the woman or the man by the body's woman-to-man slider", () => {
    expect(kitFigureOf({ gender: 0 })).toBe("female");
    expect(kitFigureOf({ gender: 100 })).toBe("male");
  });
});

describe("a fighter type's outfit", () => {
  it("has a piece for each slot, a colour for each that isn't hair, and is folded under Advanced", () => {
    const field = outfitField(KIT);
    expect(field).toMatchObject({ kind: "group", advanced: true });
    const keys = field.kind === "group" ? field.fields.map((inner) => inner.key) : [];
    expect(keys).toEqual(["top", "topColour", "hat", "hatColour", "hair", "hairColour"]);
  });

  it("starts with a piece in every slot that must hold one and nothing in the others", () => {
    expect(blankOutfit(KIT)).toMatchObject({ top: "smock", hat: NO_PIECE, hair: NO_PIECE });
    expect(DESIGN.blank).toEqual({ [OUTFIT]: blankOutfit(KIT) });
  });

  it("is a field of every fighter type that the Quaternius kit dresses", () => {
    expect(kitDesign(QUATERNIUS_KIT).fighterFields.map((field) => field.key)).toEqual([OUTFIT]);
  });
});

describe("a fighter made from a kit", () => {
  it("is made of its body's figure, its pieces in the art style's nearest colours, its hair, build and skin", () => {
    const from = fromOf(GRID.cellFrom(content(), "mob", "leader"));
    expect(from).toMatchObject({ recipe: kitRecipe(KIT), kit: "test", base: { model: "kits/test/woman.gltf", skin: [...(rgbOf("#c89070") ?? [])] }, hair: { models: ["kits/test/buns.gltf"], colour: [...(rgbOf("#8f8a80") ?? [])] }, build: kitBuild(STOUT) });
    expect(from["pieces"]).toEqual([
      { slot: "top", model: "kits/test/f-coat.gltf", colour: [...(rgbOf("#c4180f") ?? [])], skin: [...(rgbOf("#6b4325") ?? [])] },
      { slot: "hat", model: "kits/test/f-hood.gltf", colour: null, skin: null },
    ]);
  });

  it("leaves out a slot left empty", () => {
    const bare = { ...MOB, recruits: [{ ...LEADER, [OUTFIT]: outfit({ hat: NO_PIECE }) }] };
    const pieces = fromOf(GRID.cellFrom(content(undefined, undefined, [bare]), "mob", "leader"))["pieces"];
    expect((pieces as JsonObject[]).map((piece) => piece["slot"])).toEqual(["top"]);
  });

  it.each([
    ["a fighter type with no body", "ghost"],
    ["a fighter type wearing a piece the kit doesn't have", "odd"],
  ])("can't be made for %s", (_what, column) => {
    expect(GRID.cellFrom(content(), "mob", column)).toHaveProperty("cannot");
  });

  it("is out of date when the palette or the body changes", () => {
    const wanted = GRID.cellFrom(content(), "mob", "leader");
    expect(GRID.cellFrom(content({ palette: ["#2050c0"] }), "mob", "leader")).not.toEqual(wanted);
    expect(GRID.cellFrom(content(undefined, [{ ...STOUT, weight: 20 }]), "mob", "leader")).not.toEqual(wanted);
    expect(GRID.cellFrom(content({ prompt: "another mob" }), "mob", "leader")).toEqual(wanted);
  });
});

let root: string;
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "kit-fighters-"));
});
afterEach(() => rm(root, { recursive: true, force: true }));

describe("making a kit's fighter", () => {
  it("puts it together in Blender from what it is made from, naming the clips it shares, then pictures it", async () => {
    const ran: string[] = [];
    let spec: Json = null;
    const blender: Blender = {
      async run(script, args) {
        ran.push(basename(script));
        if (basename(script) === "make_kit_fighter.py") spec = JSON.parse(await readFile(args[0] ?? "", "utf8")) as Json;
        const out = args.at(-1);
        if (out) await writeFile(out, basename(script));
      },
    };
    const folders = { pipeline: join(root, "pipeline"), contentRoot: root, sources: join(root, "sources") };
    const shared = join(root, "fighters");
    await mkdir(shared);
    const places = { folder: join(root, "cell"), steps: join(root, "steps"), shared };
    const from = fromOf(GRID.cellFrom(content(), "mob", "leader"));
    const maker = fighterMaker(folders, [kitFighters(KIT, folders, blender)]);
    await maker.make({ row: "mob", column: "leader", from }, places, () => undefined);
    expect(ran).toEqual(["make_clips.py", "make_kit_fighter.py", "render_preview.py"]);
    expect(await readdir(shared)).toEqual([kitClipsFile(KIT, "female")]);
    expect(spec).toMatchObject({ name: "leader", base: from["base"], pieces: from["pieces"], clips: `../../${kitClipsFile(KIT, "female")}` });
    expect((await readdir(places.folder)).sort()).toEqual(["fighter.glb", "preview.png"]);
    expect(await readdir(places.steps)).toEqual(["1-fighter.png"]);
    ran.length = 0;
    await maker.make({ row: "mob", column: "leader", from }, places, () => undefined);
    expect(ran).toEqual(["make_kit_fighter.py", "render_preview.py"]);
  });

  it("makes another try of a fighter with other pieces and colours, the same for the same try", async () => {
    let spec: JsonObject = {};
    const blender: Blender = {
      async run(script, args) {
        if (basename(script) === "make_kit_fighter.py") spec = JSON.parse(await readFile(args[0] ?? "", "utf8")) as JsonObject;
        const out = args.at(-1);
        if (out) await writeFile(out, basename(script));
      },
    };
    const folders = { pipeline: join(root, "pipeline"), contentRoot: root, sources: join(root, "sources") };
    const places = { folder: join(root, "cell"), steps: join(root, "steps"), shared: root };
    const from = fromOf(GRID.cellFrom(content(), "mob", "leader"));
    const maker = fighterMaker(folders, [kitFighters(KIT, folders, blender)]);
    await maker.make({ row: "mob", column: "leader", from: steered(from, { note: "", variation: 2 }) }, places, () => undefined);
    expect(spec).not.toHaveProperty("steer");
    expect(spec["pieces"]).toEqual(variedFighter(KIT, from, 2)["pieces"]);
  });

  it("varies a try's pieces within their slots and the figure, and its dyes among the colours it wears", () => {
    const from = fromOf(GRID.cellFrom(content({ palette: ["#c4180f", "#f3ce63", "#1b0809", "#2040a0"] }), "mob", "leader"));
    const plain = from["pieces"] as JsonObject[];
    expect(variedFighter(KIT, from, 0)).toBe(from);
    const tries = Array.from({ length: 12 }, (_, index) => variedFighter(KIT, from, index + 1));
    expect(variedFighter(KIT, from, 5)).toEqual(tries[4]);
    expect(new Set(tries.map((tried) => JSON.stringify(tried["pieces"]))).size).toBeGreaterThan(1);
    const femaleModels = KIT.slots.flatMap((slot) => slot.options.map((option) => `kits/test/${option.models.female}`));
    for (const tried of tries) {
      const pieces = tried["pieces"] as JsonObject[];
      expect(pieces.map((piece) => piece["slot"])).toEqual(plain.map((piece) => piece["slot"]));
      for (const piece of pieces) expect(femaleModels).toContain(piece["model"]);
      for (const piece of pieces) if (piece["colour"] !== null) expect(plain.map((original) => original["colour"])).toContainEqual(piece["colour"]);
      expect(tried["base"]).toEqual(from["base"]);
    }
    expect(variedFighter(KIT, { ...from, base: { model: "elsewhere.gltf" } }, 3)["pieces"]).toEqual(plain);
  });

  it("shares one file of clips among the fighters on one base body, another among those on the other", () => {
    expect(kitClipsFile(KIT, "female")).not.toBe(kitClipsFile(KIT, "male"));
    expect(fromOf(GRID.cellFrom(content(), "mob", "leader"))["clips"]).toBe(kitClipsFile(KIT, "female"));
  });
});
