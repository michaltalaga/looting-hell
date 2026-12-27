import { mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { isSafeId } from "../../../admin/editor/ids.ts";
import type { JsonObject } from "../../../admin/editor/json.ts";
import { freshPixelDraftsFolder } from "../../../admin/lootingHell/looks/freshPixelDraftsFolder.ts";
import { CLEAR, FOR_BATTLE, MadePixelFigures } from "../../../admin/lootingHell/looks/pixelFigures.ts";
import { dressedFigure } from "../../../admin/lootingHell/wardrobe/figure.ts";
import { partHandlings } from "../../../admin/lootingHell/wardrobe/handling.ts";
import { outfitJson, outfitOf } from "../../../admin/lootingHell/wardrobe/outfit.ts";
import type { Outfit } from "../../../admin/lootingHell/wardrobe/outfit.ts";
import { MemoryMadeFiles } from "./memoryMadeFiles.ts";

const handlingOf = partHandlings(new Map([["parts", [{ id: "knife", handling: "stab" }, { id: "ladle", handling: "swing" }, { id: "mallet", handling: "swing" }]]]));

/** What a woman in a dress is made from, changed as asked. */
function outfit({ clothes = {}, right = null, name = "Hag" }: { readonly clothes?: JsonObject; readonly right?: string | null; readonly name?: string } = {}): Outfit {
  const record: JsonObject = { id: "hag", name, body: { build: "woman" }, head: { head: "head-old" }, clothes: { main: "dress", feet: "none", ...clothes }, hands: { right, left: null } };
  return outfitOf(record, dressedFigure(record, () => null, () => null, handlingOf));
}

describe("what a figure's models are made from", () => {
  it("is all it wears and how it moves, not what it is called nor what hangs in its hands", () => {
    expect(outfit({ name: "Mad Meg" })).toEqual(outfit());
    expect(outfit({ right: "ladle" })).toEqual(outfit({ right: "mallet" }));
    for (const other of [outfit({ clothes: { feet: "boots" } }), outfit({ clothes: { mainColour: "#ff0000" } }), outfit({ right: "knife" })]) expect(other).not.toEqual(outfit());
  });
});

describe.each([["as the game draws everybody", FOR_BATTLE], ["clearer from near", CLEAR]])("a figure's model for pixel art, %s", (_, manner) => {
  const plain = outfit();
  const booted = outfit({ clothes: { feet: "boots" } });
  const hooded = outfit({ clothes: { mainColour: "#3344aa" } });
  let files: MemoryMadeFiles;
  let clock: number;
  let pixels: MadePixelFigures;
  let told: number;

  beforeEach(async () => {
    files = new MemoryMadeFiles();
    clock = 0;
    told = 0;
    pixels = new MadePixelFigures(manner, files, new Map([["hag", outfitJson(plain)]]), () => clock);
    pixels.onChange(() => (told += 1));
    await pixels.read();
  });

  const drafts = () => files.made.get(manner.drafts) ?? new Map();
  /** Lets the model being made now end. */
  async function ended(): Promise<void> {
    const before = told;
    files.release();
    await expect.poll(() => told).toBeGreaterThan(before);
  }

  it("is the game's own while that shows the figure as it is, and nothing is made then", () => {
    const { model, making } = pixels.modelOf("hag", plain);
    expect(model).toBe(`${manner.inGame}/hag.glb`);
    expect(making).toBeUndefined();
    expect(files.asked).toEqual([]);
  });

  it("is made when the figure is dressed otherwise, showing the last one meanwhile, and says when it is there", async () => {
    const before = pixels.modelOf("hag", plain).model;
    expect(pixels.modelOf("hag", booted)).toEqual({ model: before, making: expect.any(String) });
    // Asking again, as every look at it does, makes nothing twice.
    pixels.modelOf("hag", booted);
    await ended();
    expect(files.asked).toHaveLength(1);
    const { model, making } = pixels.modelOf("hag", booted);
    expect(model).not.toBe(before);
    expect(making).toBeUndefined();
    expect([...drafts().values()]).toEqual([outfitJson(booted)]);
    expect([...drafts().keys()].every(isSafeId)).toBe(true);
  });

  it("shows at once in what it had on before, also after the page is opened again", async () => {
    pixels.modelOf("hag", booted);
    await ended();
    const { model } = pixels.modelOf("hag", booted);
    pixels.modelOf("hag", plain);
    expect(pixels.modelOf("hag", booted)).toEqual({ model });
    const again = new MadePixelFigures(manner, files, new Map());
    await again.read();
    expect(again.modelOf("hag", booted)).toEqual({ model });
    expect(files.asked).toHaveLength(1);
  });

  it("is made one at a time, and only for what a figure has on by then", async () => {
    pixels.modelOf("hag", booted);
    pixels.modelOf("hag", hooded);
    pixels.modelOf("hag", outfit({ right: "knife" }));
    expect(files.asked).toHaveLength(1);
    await ended();
    await expect.poll(() => files.asked).toHaveLength(2);
    await ended();
    expect([...drafts().values()]).toEqual([outfitJson(booted), outfitJson(outfit({ right: "knife" }))]);
  });

  it("isn't made for what was taken off again", async () => {
    pixels.modelOf("hag", booted);
    pixels.modelOf("hag", hooded);
    pixels.modelOf("hag", plain);
    await ended();
    expect(files.asked).toHaveLength(1);
  });

  it("has none to show meanwhile where it never had one", () => {
    expect(pixels.modelOf("new-one", booted).model).toBeNull();
  });

  it("that couldn't be made says why, isn't tried over and over, and leaves the others to be made", async () => {
    files.failWith = "no Blender";
    pixels.modelOf("hag", booted);
    await ended();
    expect(pixels.modelOf("hag", booted)).toEqual({ model: expect.stringContaining("/hag.glb"), failed: "no Blender" });
    files.failWith = null;
    expect(pixels.modelOf("hag", hooded).making).toBeDefined();
    await ended();
    expect(files.asked).toHaveLength(2);
    expect(pixels.modelOf("hag", hooded).making).toBeUndefined();
  });

  it("tells what the tool says only when it takes long, as the first time, when the tool is downloaded", () => {
    expect(pixels.modelOf("hag", booted).making).toBe("");
    files.say("Blender's own words");
    expect(pixels.modelOf("hag", booted).making).toBe("");
    clock = 60_000;
    files.say("Downloading: 20%");
    expect(told).toBeGreaterThan(0);
    expect(pixels.modelOf("hag", booted).making).toBe("Downloading: 20%");
  });
});

describe("the folder of models made to be seen in the editor", () => {
  let folder: string;

  beforeEach(async () => {
    folder = await mkdtemp(join(tmpdir(), "drafts-"));
    await mkdir(join(folder, "scripts", "shapes"), { recursive: true });
    await writeFile(join(folder, "scripts", "shapes", "hats.py"), "a hood");
  });

  afterEach(() => rm(folder, { recursive: true, force: true }));

  it("is the same while the scripts that make them are, and starts empty once one changes", async () => {
    const kept = () => freshPixelDraftsFolder(join(folder, "drafts"), join(folder, "scripts"));
    const first = kept();
    await mkdir(first, { recursive: true });
    expect(kept()).toBe(first);
    expect(await readdir(join(folder, "drafts"))).toHaveLength(1);
    await writeFile(join(folder, "scripts", "shapes", "hats.py"), "a wider hood");
    expect(kept()).not.toBe(first);
    expect(await readdir(join(folder, "drafts"))).toEqual([]);
  });

  it("leaves alone what isn't such a folder of its own", async () => {
    const drafts = join(folder, "drafts");
    await mkdir(join(drafts, "holiday-pictures"), { recursive: true });
    freshPixelDraftsFolder(drafts, join(folder, "scripts"));
    expect(await readdir(drafts)).toEqual(["holiday-pictures"]);
  });
});
