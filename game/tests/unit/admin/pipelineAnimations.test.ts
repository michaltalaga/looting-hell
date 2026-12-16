import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { MODELS_FOLDER } from "../../../admin/lootingHell/looks/makers.ts";

const GAME = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const ANIMATIONS = resolve(GAME, "../pipeline/sources/animations");
const BODIES = join(GAME, MODELS_FOLDER, "bodies");

interface Library {
  readonly file: string;
  readonly by: string;
  readonly licence: string;
  readonly page: string;
  readonly sha256: string;
}

type Clips = Record<string, { readonly library: string; readonly clip: string }>;

const readJson = async <T>(path: string): Promise<T> => JSON.parse(await readFile(path, "utf8")) as T;

/** The names of a GLB's animations, read from its JSON chunk. */
async function animationNames(path: string): Promise<string[]> {
  const data = await readFile(path);
  const length = data.readUInt32LE(12);
  const gltf = JSON.parse(data.subarray(20, 20 + length).toString("utf8")) as { animations?: { name: string }[] };
  return (gltf.animations ?? []).map((animation) => animation.name);
}

describe("the animations the pipeline gives the bodies", () => {
  it("come from libraries whose source and licence are recorded, kept exactly as downloaded", async () => {
    const sources = await readJson<Record<string, Library>>(join(ANIMATIONS, "sources.json"));
    const clips = await readJson<Clips>(join(ANIMATIONS, "clips.json"));
    const used = new Set(Object.values(clips).map((clip) => clip.library));
    expect(used.size).toBeGreaterThan(0);
    for (const id of used) {
      const library = sources[id];
      expect(library, id).toBeDefined();
      for (const recorded of [library!.by, library!.licence, library!.page]) expect(recorded.length).toBeGreaterThan(0);
      const bytes = await readFile(join(ANIMATIONS, library!.file));
      expect(createHash("sha256").update(bytes).digest("hex")).toBe(library!.sha256);
    }
  });

  it("are in every body the editor has made, under the game's names", async () => {
    const clips = Object.keys(await readJson<Clips>(join(ANIMATIONS, "clips.json"))).sort();
    const bodies = Object.keys(await readJson<Record<string, unknown>>(join(BODIES, "made.json")));
    expect(bodies.length).toBeGreaterThan(0);
    for (const body of bodies) expect((await animationNames(join(BODIES, `${body}.glb`))).sort(), body).toEqual(clips);
  });
});
