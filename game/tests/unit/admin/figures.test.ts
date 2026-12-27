import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { JsonObject } from "../../../admin/editor/json.ts";
import { isShown } from "../../../admin/editor/schema.ts";
import type { GroupField } from "../../../admin/editor/schema.ts";
import { BODIES, modelsOf } from "../../../admin/lootingHell/wardrobe/bodies.ts";
import type { Body } from "../../../admin/lootingHell/wardrobe/bodies.ts";
import { WARDROBE_PARTS, dressedFigure, wardrobeModel } from "../../../admin/lootingHell/wardrobe/figure.ts";
import { FIGURES, FIGURES_CHECK, figuresCheckOn, figuresOn, newFigure } from "../../../admin/lootingHell/wardrobe/figures.ts";
import { HANDLINGS, partHandlings } from "../../../admin/lootingHell/wardrobe/handling.ts";
import { none, one } from "../../../admin/lootingHell/wardrobe/slots.ts";
import { piecesFor, wearableBy } from "./wearable.ts";

const GAME = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const PUBLIC = resolve(GAME, "public");
/** The script that names the shapes standing for each of the wardrobe's pieces in pixel art, a line each. */
const PIXEL_PIECES = resolve(GAME, "../pipeline/pixel_wardrobe/pieces.py");
const FIGURE_FILES = resolve(GAME, "src/themes/lootingHell/content/figures");
/** What Michal set for a whole figure (2026-12-23): 7,000 to 8,000 triangles, 10,000 where it needs them. */
const MOST_TRIANGLES = 10_000;

const PARTS: JsonObject[] = [
  { id: "knife", name: "Knife", place: "hand", handling: "stab" },
  { id: "sword", name: "Sword", place: "hand", handling: "swing" },
  { id: "ladle", name: "Ladle", place: "hand", handling: "swing" },
  { id: "arquebus", name: "Arquebus", place: "hand", handling: "gun" },
  { id: "bow", name: "Bow", place: "hand", handling: "bow" },
  { id: "beret", name: "Beret", place: "hat" },
];
const handlingOf = partHandlings(new Map([["parts", PARTS]]));
const partUrl = (_collection: string, id: string) => `/api/made/parts/${id}`;

/** A new figure in a dress, changed as asked in each of its groups. */
function figure(change: { readonly body?: JsonObject; readonly head?: JsonObject; readonly clothes?: JsonObject; readonly hands?: JsonObject } = {}): JsonObject {
  const plain = FIGURES.schema.blank([], "Meg");
  const blank: JsonObject = { ...plain, clothes: { ...(plain["clothes"] as JsonObject), main: "dress" } };
  return { ...blank, ...Object.fromEntries(Object.entries(change).map(([key, values]) => [key, { ...(blank[key] as JsonObject), ...values }])) };
}

const shown = (record: JsonObject) => dressedFigure(record, partUrl, () => null, handlingOf);
const pieces = (record: JsonObject) => (shown(record).worn ?? []).map((worn) => worn.model.split("/").at(-1));
const group = (key: string) => FIGURES.schema.fields.find((field): field is GroupField => field.kind === "group" && field.key === key)!;
const fieldsShown = (key: string, record: JsonObject) => group(key).fields.filter((field) => isShown(field, { holder: record[key] as JsonObject, fields: group(key).fields, record })).map((field) => field.key);
const problems = (record: JsonObject, parts = PARTS) => FIGURES_CHECK.problems(new Map([["figures", [record]], ["parts", parts]]));
const clipOf = (record: JsonObject, id: string) => shown(record).moves?.find((move) => move.id === id)?.clip;

interface ModelFile {
  readonly meshes?: { name: string; primitives: { indices: number }[] }[];
  readonly accessors: { count: number; bufferView: number; byteOffset?: number; componentType: number }[];
  readonly bufferViews: { byteOffset?: number }[];
  readonly nodes: { name: string; translation?: number[] }[];
  readonly animations?: { name: string; channels: { sampler: number; target: { node: number; path: string } }[]; samplers: { output: number }[] }[];
}

/** What a model's file says it holds, and the numbers it holds. */
function modelFile(url: string): ModelFile & { readonly numbers: Buffer } {
  const file = readFileSync(resolve(PUBLIC, url.slice(1)));
  const end = 20 + file.readUInt32LE(12);
  return { ...(JSON.parse(file.subarray(20, end).toString("utf8")) as ModelFile), numbers: file.subarray(end + 8) };
}

/** How glTF marks turns kept as whole numbers, each a share of the largest there is. */
const SHORT = 5122;
const LARGEST_SHORT = 32767;

/** The turns, four numbers each, that a part of a model's numbers holds. */
function turnsAt(model: ReturnType<typeof modelFile>, accessor: number): number[][] {
  const { count, bufferView, byteOffset = 0, componentType } = model.accessors[accessor]!;
  const start = byteOffset + (model.bufferViews[bufferView]!.byteOffset ?? 0);
  const read = (at: number) => (componentType === SHORT ? model.numbers.readInt16LE(start + 2 * at) / LARGEST_SHORT : model.numbers.readFloatLE(start + 4 * at));
  return Array.from({ length: count }, (_, turn) => [0, 1, 2, 3].map((part) => read(4 * turn + part)));
}

/** Whether two turns are one: four numbers and their opposites stand for the same turn. */
function sameTurn(one: readonly number[], other: readonly number[]): boolean {
  return [1, -1].some((sign) => one.every((part, index) => Math.abs(part - sign * other[index]!) <= 0.001));
}

/** A model's meshes with their triangles. */
function meshesIn(url: string): Map<string, number> {
  const json = modelFile(url);
  return new Map((json.meshes ?? []).map((mesh) => [mesh.name, mesh.primitives.reduce((sum, primitive) => sum + json.accessors[primitive.indices]!.count / 3, 0)]));
}

describe("a figure dressed from the wardrobe", () => {
  it("wears one piece from each slot that has one, on its own build's body", () => {
    const man = figure({ body: { build: "man" }, head: { head: "head-old", hair: "hair-braids" }, clothes: { main: "tunic", legs: "skirt", apron: "apron" } });
    expect(shown(man).model).toBe(wardrobeModel("man", "body"));
    expect(shown(man).worn?.every((worn) => worn.model.startsWith("/models/wardrobe/man/"))).toBe(true);
    expect(new Set(pieces(man))).toEqual(new Set(["apron.glb", "hair-braids.glb", "head-old.glb", "skirt.glb", "tunic.glb"]));
  });

  it("leaves out the skin and the hair that what it wears covers", () => {
    const hidden = (change: Parameters<typeof figure>[0]) => shown(figure(change)).hide ?? [];
    expect(hidden({ clothes: { feet: "none" } })).not.toContain("skin-feet");
    expect(hidden({ clothes: { feet: "boots" } })).toContain("skin-feet");
    expect(hidden({ head: { hair: "hair-matted", hat: "hat-kettle" } })).toEqual(expect.arrayContaining(["dyed-crown"]));
    expect(hidden({ head: { hair: "hair-matted", hat: "hat-kettle" } })).not.toContain("dyed-lengths");
    expect(hidden({ head: { hair: "hair-matted", hat: "hat-hood" } })).toEqual(expect.arrayContaining(["dyed-crown", "dyed-lengths"]));
  });

  it("drops what a head can't wear, and keeps it for when a human head is back", () => {
    const goat = figure({ head: { head: "head-goat", hair: "hair-matted", mark: "both" } });
    expect(pieces(goat)).toEqual(["head-goat.glb", "dress.glb"]);
    expect(fieldsShown("head", goat)).toEqual(["head", "furColour", "scar"]);
    expect((goat["head"] as JsonObject)["hair"]).toBe("hair-matted");
  });

  it("has a scar on whatever face it has, beside any mark, and none on a skull", () => {
    const cut = (head: string, mark = "none") => pieces(figure({ head: { head, mark, scar: "eye" } }));
    expect(cut("head-old", "both")).toEqual(["head-old-scarred.glb", "third-eye.glb", "horns.glb", "dress.glb"]);
    expect(cut("head-pig")).toEqual(["head-pig-scarred.glb", "dress.glb"]);
    expect(cut("head-skull")).toEqual(["head-skull.glb", "dress.glb"]);
  });

  it("offers something for the legs only with a tunic, and a colour only for what can be dyed", () => {
    expect(fieldsShown("clothes", figure())).not.toEqual(expect.arrayContaining(["legs"]));
    expect(fieldsShown("clothes", figure())).not.toEqual(expect.arrayContaining(["legsColour"]));
    expect(fieldsShown("clothes", figure({ clothes: { main: "tunic", feet: "boots" } }))).toEqual(expect.arrayContaining(["legs", "legsColour"]));
    expect(fieldsShown("clothes", figure({ clothes: { feet: "boots" } }))).not.toContain("feetColour");
    expect(fieldsShown("clothes", figure({ clothes: { feet: "wraps-feet" } }))).toContain("feetColour");
  });

  it("is coloured by slot, its skin the same on its head as on its body, and as stout as it is set", () => {
    const red = shown(figure({ body: { skin: "#aa8866", stoutness: 50 }, clothes: { mainColour: "#ff0000", feet: "boots" } }));
    const worn = (piece: string) => red.worn?.find((candidate) => candidate.model.endsWith(`/${piece}.glb`))?.tints ?? {};
    expect(red.tints?.["skin-hands"]).toBe("#aa8866");
    expect(worn("head-young")["skin"]).toBe("#aa8866");
    expect(worn("dress")["dyed"]).toBe("#ff0000");
    expect(worn("boots")["dyed"]).toBeUndefined();
    expect(red.shapes?.["stout"]).toBeCloseTo(0.5);
  });

  it("is bare bones as readily as skin: clothed as the living are, in a colour of its own, and never stout", () => {
    const dead = figure({ body: { build: "skeleton", skin: "#aa8866", bone: "#eeddbb", stoutness: 50 }, head: { head: "head-skull", hat: "hat-kettle" }, clothes: { main: "tunic", legs: "trousers", over: "breastplate", feet: "boots" } });
    expect(new Set(pieces(dead))).toEqual(new Set(["head-skull.glb", "hat-kettle.glb", "tunic.glb", "trousers.glb", "breastplate.glb", "boots.glb"]));
    expect(shown(dead).model).toBe(wardrobeModel("skeleton", "body"));
    expect(shown(dead).tints?.["skin-hands"]).toBe("#eeddbb");
    expect(shown(dead).worn?.find((worn) => worn.model.endsWith("/head-skull.glb"))?.tints?.["skin"]).toBe("#eeddbb");
    expect(shown(dead).shapes?.["stout"] ?? 0).toBe(0);
    expect(fieldsShown("body", dead)).toEqual(["build", "bone"]);
    expect(fieldsShown("body", figure())).toEqual(["build", "skin", "stoutness"]);
  });

  it("wears the first of what there is in a slot that its record says nothing of, as one made before that slot was", () => {
    expect(pieces({ id: "meg", name: "Meg", body: { build: "man" } })).toEqual(["head-young.glb", "dress.glb"]);
    expect(problems({ id: "meg", name: "Meg", body: { build: "man" } })).toEqual([]);
  });

  it("may be a skeleton with nothing on, which nobody with flesh may be", () => {
    const bare = { head: { head: "head-skull" }, clothes: { main: "none", over: "none", belt: "belt", feet: "none" } };
    expect(pieces(figure({ body: { build: "skeleton" }, ...bare }))).toEqual(["head-skull.glb"]);
    expect(pieces(figure({ body: { build: "woman" }, ...bare }))).toEqual(["head-skull.glb", "dress.glb", "belt.glb"]);
  });

  it("puts on what was chosen for bones only while its body is bones, and keeps the choice", () => {
    const nailed = { head: { head: "head-skull-nailed" }, clothes: { main: "rags", ribs: "nailed-heart", neck: "collar-chain", shoulder: "shoulder-spikes", feet: "none" } };
    expect(new Set(pieces(figure({ body: { build: "skeleton" }, ...nailed })))).toEqual(new Set(["head-skull-nailed.glb", "rags.glb", "nailed-heart.glb", "collar-chain.glb", "shoulder-spikes.glb"]));
    const woman = figure({ body: { build: "woman" }, ...nailed });
    expect(pieces(woman)).toEqual(["head-young.glb", "dress.glb"]);
    expect((woman["clothes"] as JsonObject)["ribs"]).toBe("nailed-heart");
    expect(problems(woman)).toEqual([]);
  });

  it("holds the game's own parts in either hand, but the wardrobe's where it has them", () => {
    const held = shown(figure({ hands: { right: "ladle", left: "sword" } })).attached;
    expect(held?.map(({ model, bone }) => [model, bone])).toEqual([[wardrobeModel("held", "ladle"), "socket_hand_r"], ["/api/made/parts/sword", "socket_hand_l"]]);
  });

  it("moves as what is in its right hand is used, whatever the left one holds", () => {
    const attacks = [null, "knife", "sword", "arquebus"].map((right) => clipOf(figure({ hands: { right } }), "attack"));
    expect(new Set(attacks).size).toBe(attacks.length);
    expect(clipOf(figure({ hands: { right: "knife", left: "sword" } }), "attack")).toBe(clipOf(figure({ hands: { right: "knife" } }), "attack"));
    expect(clipOf(figure({ hands: { right: "arquebus" } }), "idle")).not.toBe(clipOf(figure({ hands: { right: "knife" } }), "idle"));
    expect(clipOf(figure({ hands: { right: "arquebus" } }), "reload")).toBeDefined();
    expect(clipOf(figure({ hands: { right: "knife" } }), "reload")).toBeUndefined();
  });

  it("has what its weapon shoots beside it, where that is seen, for its moves to put on it and take away", () => {
    const loaded = (right: string | null) => shown(figure({ hands: { right } })).attached?.filter((attachment) => attachment.loaded).map(({ model }) => model);
    expect(loaded("bow")).toEqual([wardrobeModel("held", "arrow")]);
    for (const other of [null, "knife", "arquebus"]) expect(loaded(other), String(other)).toEqual([]);
  });

  it("isn't saved with a thing for two hands in its left one, or beside another, nor with one that doesn't say how it is used", () => {
    expect(problems(figure({ hands: { right: "arquebus" } }))).toEqual([]);
    expect(problems(figure({ hands: { right: "arquebus", left: "knife" } }))).toHaveLength(1);
    expect(problems(figure({ hands: { left: "arquebus" } }))).toHaveLength(1);
    expect(problems(figure(), [{ id: "club", name: "Club", place: "hand" }])).toHaveLength(1);
  });

  it("isn't saved with a piece the wardrobe hasn't got, or something in a hand that isn't held", () => {
    expect(problems(figure({ hands: { right: "knife" } }))).toEqual([]);
    expect(problems(figure({ clothes: { over: "ballgown" } }))).toHaveLength(1);
    expect(problems(figure({ hands: { right: "beret", left: "ghost" } }))).toHaveLength(2);
  });
});

describe("a new fighter's figure", () => {
  it.each(BODIES.map(({ id }) => [id]))("may be made on the %s, and saved as it is", (id) => {
    const made = newFigure("Recruit", id);
    expect(made["body"]).toMatchObject({ build: id });
    expect(problems({ ...made, name: "Recruit" })).toEqual([]);
  });

  it.each(["woman", "man"])("is plainly dressed on the %s", (id) => {
    expect(pieces(newFigure("Recruit", id))).toEqual(expect.arrayContaining(["tunic.glb", "trousers.glb"]));
  });

  it("has an id of its own beside every other figure's", () => {
    const content = new Map([["warbands", [{ id: "mob", recruits: [{ id: "a", figure: { id: "hag" } }] }]], ["figures", [{ id: "hag-2" }]]]);
    expect(newFigure("Hag", "woman", content)["id"]).toBe("hag-3");
    // A creature's models are filed under its id, where a figure's own are looked for.
    expect(newFigure("Hellhound", "hellhound")["id"]).not.toBe("hellhound");
  });
});

describe("a body of another shape", () => {
  /** A made-up one on four legs, which wears a vest and holds nothing. */
  const DOG: Body = {
    id: "dog",
    label: "Dog",
    colour: { key: "fur", label: "Fur colour", blank: "#806040" },
    regions: ["skin-trunk", "skin-legs"],
    stout: false,
    wears: [{ key: "trunk", label: "Trunk", slots: [{ key: "vest", label: "Vest", choices: [none("None"), one("vest", "Vest", { covers: ["skin-trunk"], dyed: true })], dye: { key: "vestColour", label: "Vest colour", blank: "#aa2211" } }] }],
    grips: [],
    moves: [{ id: "bark", label: "Bark", clip: "bark" }],
  };
  const bodies = [...BODIES, DOG];
  const collection = figuresOn(bodies);
  const dressed = (record: JsonObject) => dressedFigure(record, partUrl, () => null, handlingOf, bodies);
  const wrong = (record: JsonObject) => figuresCheckOn(bodies).problems(new Map([["figures", [record]], ["parts", PARTS]]));
  const groupsShown = (record: JsonObject) => collection.schema.fields.filter((field) => field.kind === "group" && isShown(field, { holder: record, fields: collection.schema.fields, record })).map((field) => field.key);

  it("is dressed as people are, in what it wears, coloured, over its own regions, with its own moves", () => {
    const dog = dressed({ id: "rex", name: "Rex", body: { build: "dog", fur: "#111111" }, trunk: { vest: "vest", vestColour: "#00ff00" } });
    expect(dog.model).toBe(wardrobeModel("dog", "body"));
    expect(dog.worn).toEqual([{ part: "trunk.vest", model: wardrobeModel("dog", "vest"), tints: { skin: "#111111", dyed: "#00ff00" } }]);
    expect(dog.hide).toEqual(["skin-trunk"]);
    expect(dog.tints).toEqual({ "skin-trunk": "#111111", "skin-legs": "#111111" });
    expect(dog.moves).toEqual(DOG.moves);
  });

  it("has its own choices on its page and none of a person's, and a person none of its", () => {
    expect(groupsShown({ body: { build: "dog" } })).toEqual(["body", "trunk"]);
    expect(groupsShown({ body: { build: "man" } })).toEqual(["body", "head", "clothes", "hands"]);
  });

  it("is a model of its own, while bodies of one kind are one", () => {
    expect(modelsOf(bodies).map(({ id, bodies: kinds }) => [id, kinds.map((body) => body.id)])).toEqual([["human", ["woman", "man"]], ["skeleton", ["skeleton"]], ["flayer", ["flayer"]], ["hellhound", ["hellhound"]], ["dog", ["dog"]]]);
  });

  it("may be given to a figure dressed as a person, which keeps what it wore for later but puts none of it on, nor holds a thing", () => {
    const turned = { ...figure({ clothes: { feet: "boots" }, hands: { right: "knife" } }), body: { build: "dog" } };
    expect(dressed(turned).worn).toEqual([]);
    expect(dressed(turned).attached).toEqual([]);
    expect(dressed(turned).moves).toEqual(DOG.moves);
    expect(wrong(turned)).toEqual([]);
    expect(wrong({ ...turned, trunk: { vest: "tunic" } })).toHaveLength(1);
    expect(dressed({ ...turned, body: { build: "woman" } }).worn?.map((worn) => worn.model)).toContain(wardrobeModel("woman", "boots"));
  });

  it("isn't saved where the wardrobe hasn't got it", () => {
    expect(problems(figure({ body: { build: "dog" } }))).toHaveLength(1);
  });
});

/** The bodies the wardrobe has pieces for: a creature is sculpted whole. */
const DRESSED = BODIES.filter((body) => !body.whole);

describe("the wardrobe's models", () => {
  it.each(DRESSED.map((body) => [body.id, body] as const))("has every piece the %s can wear, with something to dye in each that is dyed", (build, body) => {
    const choices = wearableBy(body);
    expect(existsSync(resolve(PUBLIC, wardrobeModel(build, "clips").slice(1)))).toBe(true);
    expect(new Set(meshesIn(wardrobeModel(build, "body")).keys())).toEqual(new Set(body.regions));
    for (const piece of new Set(choices.flatMap((choice) => choice.pieces))) expect(meshesIn(wardrobeModel(build, piece)).size, piece).toBeGreaterThan(0);
    for (const { dye, choices: offered } of body.wears.flatMap((section) => section.slots)) {
      for (const choice of offered.filter((candidate) => candidate.dyed && choices.includes(candidate))) {
        const meshes = choice.pieces.flatMap((piece) => [...meshesIn(wardrobeModel(build, piece)).keys()]);
        expect(meshes.some((mesh) => (dye?.meshes ?? ["dyed"]).includes(mesh)), choice.id).toBe(true);
      }
    }
    for (const [plain, other] of choices.flatMap((choice) => Object.entries(choice.instead ?? {}))) {
      expect([...meshesIn(wardrobeModel(build, other)).keys()], other).toEqual([...meshesIn(wardrobeModel(build, plain)).keys()]);
    }
  });

  it.each(DRESSED.map((body) => [body.id, body] as const))("keeps the %s's hands closed in every move, round the place where they hold things", (build, { grips }) => {
    const clips = modelFile(wardrobeModel(build, "clips"));
    const place = (model: ModelFile, bone: string) => model.nodes.find((node) => node.name === bone)?.translation;
    for (const { bone } of grips) expect(place(clips, bone), bone).toEqual(place(modelFile(wardrobeModel(build, "body")), bone));
    const closed = new Map<number, number[]>();
    const opening = new Set<string>();
    for (const { name, channels, samplers } of clips.animations ?? []) {
      for (const { sampler, target } of channels.filter((channel) => /^(thumb|index|middle|ring|pinky)_/.test(clips.nodes[channel.target.node]!.name))) {
        for (const turn of turnsAt(clips, samplers[sampler]!.output)) {
          const first = closed.get(target.node) ?? turn;
          closed.set(target.node, first);
          if (!sameTurn(turn, first)) opening.add(name);
        }
      }
    }
    expect(closed.size).toBe(30);
    expect([...opening]).toEqual([]);
  });

  it.each(DRESSED.map((body) => [body.id, body] as const))("has the %s's clip for every move a figure is offered, and what it holds in its place in each", (build, { grips, moves }) => {
    const clips = modelFile(wardrobeModel(build, "clips"));
    const made = new Map((clips.animations ?? []).map(({ name, channels }) => [name, channels.map((channel) => `${clips.nodes[channel.target.node]!.name} ${channel.target.path}`)]));
    for (const { id, clip } of [...moves, ...HANDLINGS.flatMap((handling) => handling.moves)]) {
      expect(made.has(clip), `${id}: ${clip}`).toBe(true);
      // A clip that said nothing of what is held would leave it where the clip before had it.
      for (const { bone } of grips) expect(made.get(clip), clip).toEqual(expect.arrayContaining([`${bone} rotation`, `${bone} translation`]));
    }
  });

  it("has things of its own to hold", () => {
    for (const part of WARDROBE_PARTS) expect(meshesIn(wardrobeModel("held", part)).size, part).toBeGreaterThan(0);
  });

  it("has shapes for pixel art for all that can be worn or held, or a figure that puts one on couldn't be shown there", () => {
    const shaped = [...readFileSync(PIXEL_PIECES, "utf8").matchAll(/^ {4}"([\w-]+)": /gm)].map(([, piece]) => piece);
    expect(DRESSED.flatMap(piecesFor).filter((piece) => !shaped.includes(piece))).toEqual([]);
    for (const manner of ["sculpted", "clear"]) for (const part of WARDROBE_PARTS) expect(meshesIn(`/models/trial/dressed/${manner}/held/${part}.glb`).size, `${manner} ${part}`).toBeGreaterThan(0);
  });

  it.each(readdirSync(FIGURE_FILES))("dresses %s in no more triangles than a figure may have", (file) => {
    const dressed = shown(JSON.parse(readFileSync(resolve(FIGURE_FILES, file), "utf8")) as JsonObject);
    const models = [dressed.model, ...(dressed.worn ?? []).map((worn) => worn.model)];
    const triangles = models.flatMap((model) => [...meshesIn(model)]).filter(([mesh]) => !dressed.hide?.includes(mesh)).reduce((sum, [, count]) => sum + count, 0);
    expect(triangles).toBeLessThanOrEqual(MOST_TRIANGLES);
  });
});
