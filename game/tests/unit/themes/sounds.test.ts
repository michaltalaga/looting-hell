import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { BODIES } from "../../../admin/lootingHell/wardrobe/bodies";
import type { SoundId } from "../../../src/domain/model/sound";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { LOOTING_HELL_SOUNDS } from "../../../src/themes/lootingHell/sounds";
import { SOUND_BOOK } from "../../../src/themes/lootingHell/soundBook";
import { TRIAL_WEAPONS } from "../../../src/themes/trialBattle/trialBands";
import { TRIAL_TERRAINS } from "../../../src/themes/trialBattle/trialTerrains";
import { RECIPES } from "../../../tools/sounds/recipes";

const FILES = resolve(import.meta.dirname, "../../../src/themes/lootingHell/sounds");
const SOURCES = resolve(import.meta.dirname, "../../../../pipeline/sources/sounds");
const { sounds, music, openings, weapons, places, camp, buildingSite, wrongPatient, scenery, steps, voiceOf } = LOOTING_HELL_SOUNDS;

describe("Looting Hell's sounds", () => {
  it("each have their files, and every file is one of a sound's", () => {
    const silent = Object.entries(sounds).filter(([, { takes }]) => takes.length === 0).map(([id]) => id);
    expect(silent).toEqual([]);
    expect(Object.values(sounds).flatMap(({ takes }) => takes)).toHaveLength(readdirSync(FILES).length);
  });

  it("are each made by a recipe, with as many takes as it has", () => {
    expect(Object.fromEntries(Object.entries(RECIPES).map(([id, takes]) => [id, takes.length]))).toEqual(Object.fromEntries(Object.entries(sounds).map(([id, { takes }]) => [id, takes.length])));
  });

  it("are there for all that names one: weapons, voices, places, steps, music and scenery", () => {
    const named: readonly (SoundId | null)[] = [
      ...music.camp,
      ...music.battle,
      ...openings.flatMap(({ battle, fight }) => [battle, fight]),
      ...Object.values(weapons).flatMap(({ swing, fires, hit, miss }) => [swing, fires, hit, miss]),
      ...[null, "woman", "man", "skeleton", "flayer", "hellhound", "worm", "dog", "a figure nobody made"].flatMap((figure) => Object.values(voiceOf(figure))),
      ...[camp, ...Object.values(places)].flatMap(({ beds, strays }) => [...Object.keys(beds), ...strays.map(({ sound }) => sound)]),
      ...[...buildingSite, ...wrongPatient].map(({ sound }) => sound),
      ...Object.values(scenery),
      ...Object.values(steps),
    ];
    expect([...new Set(named)].filter((id) => id !== null && !(id in SOUND_BOOK))).toEqual([]);
  });

  it("have every piece of music in turn in the camp or in battle, but for those a battle ends with", () => {
    const ENDS: readonly SoundId[] = ["music-victory", "music-defeat"];
    const pieces = Object.entries(sounds).filter(([id, { kind }]) => kind === "music" && !ENDS.includes(id)).map(([id]) => id);
    expect([...music.camp, ...music.battle].toSorted()).toEqual(pieces.toSorted());
  });

  it("are what each weapon and battlefield asks for by name", () => {
    for (const { id, weapon, sound } of [...LOOTING_HELL.equipment, ...TRIAL_WEAPONS]) if (weapon) expect(sound && weapons[sound], id).toBeDefined();
    for (const { id, sound } of [...(LOOTING_HELL.battlefield?.terrains ?? []), ...TRIAL_TERRAINS]) if (sound) expect(places[sound], id).toBeDefined();
  });

  it("give nobody but a man a man's voice, as a new kind of body would have one", () => {
    expect(BODIES.filter(({ id }) => voiceOf(id).dies === voiceOf("man").dies).map(({ id }) => id)).toEqual(["man"]);
  });
});

describe("the recordings they are made from", () => {
  interface Source {
    readonly licence: string;
    readonly page: string;
    readonly by: string;
    readonly files: Readonly<Record<string, unknown>>;
  }
  const listed = JSON.parse(readFileSync(join(SOURCES, "sources.json"), "utf8")) as Readonly<Record<string, Source>>;

  it("are free for any use, and say whose they are and where they came from", () => {
    for (const [id, { licence, page, by }] of Object.entries(listed)) {
      expect(licence, id).toMatch(/^CC0 1\.0/);
      expect(page, id).toMatch(/^https:\/\//);
      expect(by, id).not.toBe("");
    }
  });

  it("are all kept beside the list, and all listed that a recipe uses", () => {
    const files = new Set(Object.values(listed).flatMap(({ files }) => Object.keys(files)));
    expect([...files].filter((file) => !existsSync(join(SOURCES, file)))).toEqual([]);
    const used = new Set(Object.values(RECIPES).flatMap((takes) => takes.flatMap(({ cuts }) => cuts.map(({ file }) => file))));
    expect([...used].filter((file) => !files.has(file))).toEqual([]);
    expect([...files].filter((file) => !used.has(file)), "kept for nothing").toEqual([]);
  });
});
