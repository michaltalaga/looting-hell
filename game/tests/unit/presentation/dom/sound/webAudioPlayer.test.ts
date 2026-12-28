import { afterEach, describe, expect, it, vi } from "vitest";
import type { SoundDefinition, SoundKind, Soundscape } from "../../../../../src/domain/model/sound";
import { WebAudioPlayer } from "../../../../../src/presentation/dom/sound/webAudioPlayer";
import { FakeAudio, settle } from "./fakeAudio";

const sound = (kind: SoundKind, volume: number, ...takes: readonly string[]): SoundDefinition => ({ name: kind, kind, volume, takes });
const SOUNDS = {
  click: sound("interface", 0.5, "click"),
  step: sound("steps", 0.5, "step-1", "step-2", "step-3"),
  silent: sound("battle", 1),
  march: sound("music", 0.8, "march"),
  lament: sound("music", 0.6, "lament"),
  end: sound("music", 0.7, "end-1", "end-2"),
  wind: sound("surroundings", 0.4, "wind"),
  river: sound("surroundings", 0.4, "river"),
  crow: sound("surroundings", 0.2, "crow"),
};
const FIELD: Soundscape = { name: "Field", beds: { wind: 1 }, strays: [{ sound: "crow", every: { min: 10, max: 30 } }] };
/** Long enough for any fade, and for the quiet between two pieces. */
const A_WHILE = 6;

function setUp(allowed = true) {
  const audio = new FakeAudio();
  if (!allowed) audio.state = "suspended";
  const player = new WebAudioPlayer(audio.parts(SOUNDS));
  return { audio, player, files: () => audio.heard().map(({ file }) => file) };
}

afterEach(() => vi.restoreAllMocks());

describe("a sound", () => {
  it("is heard at its moment, as loud as it is beside the others", async () => {
    const { audio, player } = setUp();
    audio.now = 10;
    player.play("click", { after: 0.5 });
    await settle();
    expect(audio.heard()).toEqual([{ file: "click", loud: SOUNDS.click.volume }]);
    expect(audio.sources[0]?.startedAt).toBe(10.5);
  });

  it("is dropped before the player has touched the page, and kept for no later", async () => {
    const { audio, player } = setUp(false);
    player.play("click");
    player.wake();
    await settle();
    expect(audio.heard()).toEqual([]);
    player.play("click");
    await settle();
    expect(audio.heard()).toHaveLength(1);
  });

  it("asked for many times in one moment is heard once, and again a moment later", async () => {
    const { audio, player, files } = setUp();
    for (let i = 0; i < 5; i++) player.play("click");
    await audio.pass(1);
    player.play("click");
    await settle();
    expect(files()).toEqual(["click", "click"]);
  });

  it("with several takes is another one each time, a little higher or lower where it comes over and over", async () => {
    const { audio, player, files } = setUp();
    for (let i = 0; i < 20; i++) {
      audio.roll = (i * 0.37) % 1;
      player.play("step");
      await audio.pass(1);
    }
    const takes = files();
    expect(takes).toHaveLength(20);
    expect(takes.every((take, index) => take !== takes[index - 1])).toBe(true);
    expect(new Set(audio.sources.map(({ playbackRate }) => playbackRate.value)).size).toBeGreaterThan(1);
  });

  it("whose file comes in too late for what was seen isn't heard, but the next time it is", async () => {
    const { audio, player } = setUp();
    let letGo = () => {};
    audio.slow = new Promise((resolve) => void (letGo = resolve));
    player.play("click");
    await audio.pass(2);
    letGo();
    await settle();
    expect(audio.heard()).toEqual([]);
    player.play("click");
    await settle();
    expect(audio.heard()).toHaveLength(1);
    expect(audio.fetched, "fetched once for all").toEqual(["click"]);
  });

  it("that can't be fetched is only warned of, and is tried again", async () => {
    const { audio, player } = setUp();
    const warned = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    audio.missing.add("click");
    player.play("click");
    player.prepare(["click", "a sound there isn't"]);
    await settle();
    expect(warned).toHaveBeenCalledTimes(1);
    audio.missing.clear();
    audio.now = 1;
    player.play("click");
    await settle();
    expect(audio.heard()).toHaveLength(1);
  });

  it("that has no files, or isn't there, is nothing", async () => {
    const { audio, player } = setUp();
    player.play("silent");
    player.play("a sound there isn't");
    await settle();
    expect(audio.heard()).toEqual([]);
  });

  it("prepared is at hand, and hushed dies away", async () => {
    const { audio, player } = setUp();
    player.prepare(["click"]);
    await settle();
    expect(audio.fetched).toEqual(["click"]);
    player.play("click");
    await settle();
    player.hush("click");
    player.hush("step");
    expect(audio.heard()).toEqual([]);
    const [ended] = audio.sources;
    ended?.end();
    player.hush("click");
    expect(audio.fetched).toHaveLength(1);
  });
});

describe("the volumes", () => {
  it("are those of the music and of everything else", async () => {
    const { audio, player } = setUp();
    player.music(["march"]);
    player.surround(FIELD);
    await settle();
    player.play("click");
    await settle();
    const loud = () => Object.fromEntries(audio.heard().map((one) => [one.file, one.loud]));
    player.setVolumes({ music: 0.5, effects: 0 });
    expect(loud()).toEqual({ march: SOUNDS.march.volume * 0.5, wind: 0, click: 0 });
    player.setVolumes({ music: 0, effects: 1 });
    expect(loud()).toEqual({ march: 0, wind: SOUNDS.wind.volume, click: SOUNDS.click.volume });
  });
});

describe("the music", () => {
  it("waits for the player to touch the page, then goes round its pieces with a breath between", async () => {
    const { audio, player, files } = setUp(false);
    player.music(["march", "lament"]);
    await audio.pass(A_WHILE);
    expect(files()).toEqual([]);
    player.wake();
    await settle();
    expect(files()).toEqual(["march"]);
    audio.elements[0]?.end();
    await audio.pass(1);
    expect(audio.elements, "a breath first").toHaveLength(1);
    await audio.pass(A_WHILE);
    expect(audio.elements.map(({ address }) => address)).toEqual(["march", "lament"]);
    audio.elements[1]?.end();
    await audio.pass(A_WHILE);
    expect(audio.elements.map(({ address }) => address)).toEqual(["march", "lament", "march"]);
  });

  it("plays on when the same is asked for again, and gives way to another", async () => {
    const { audio, player } = setUp();
    player.music(["march"]);
    player.music(["march"]);
    await settle();
    expect(audio.elements).toHaveLength(1);
    player.music(["lament"], "once");
    await audio.pass(A_WHILE);
    expect(audio.elements.map(({ address, paused }) => [address, paused])).toEqual([["march", true], ["lament", false]]);
    audio.elements[1]?.end();
    await audio.pass(A_WHILE);
    expect(audio.elements, "once is once").toHaveLength(2);
  });

  it("takes another take of a piece each time it comes round", async () => {
    const { audio, player } = setUp();
    for (let time = 0; time < 4; time++) {
      player.music(["end"], "once");
      await audio.pass(A_WHILE);
    }
    const heard = audio.elements.map(({ address }) => address);
    expect(heard).toHaveLength(4);
    expect(heard.filter((take, index) => take === heard[index - 1])).toEqual([]);
  });

  it("stops for silence, also in the breath between two pieces", async () => {
    const { audio, player, files } = setUp();
    player.music(["march", "lament"]);
    audio.elements[0]?.end();
    player.music([]);
    await audio.pass(A_WHILE);
    expect(audio.elements).toHaveLength(1);
    expect(audio.elements[0]?.address).toBe("march");
    expect(files().filter((file) => file === "lament")).toEqual([]);
  });

  it("goes on to the next piece past one that can't be played", async () => {
    const { audio, player } = setUp();
    audio.missing.add("march");
    player.music(["march", "lament"]);
    await audio.pass(A_WHILE);
    expect(audio.elements.map(({ address }) => address)).toEqual(["march", "lament"]);
  });
});

describe("the surroundings", () => {
  it("begin once the page may be heard, and go round", async () => {
    const { audio, player } = setUp(false);
    player.surround(FIELD);
    await settle();
    expect(audio.heard()).toEqual([]);
    player.wake();
    await settle();
    expect(audio.heard()).toEqual([{ file: "wind", loud: SOUNDS.wind.volume }]);
    expect(audio.sources[0]?.loop).toBe(true);
  });

  it("change with the place: what both have goes on, as loud as it is there, the rest comes and goes", async () => {
    const { audio, player } = setUp();
    player.surround(FIELD);
    await settle();
    player.surround({ name: "Ford", beds: { wind: 0.5, river: 1 }, strays: [] });
    await settle();
    expect(audio.heard()).toEqual([{ file: "wind", loud: SOUNDS.wind.volume * 0.5 }, { file: "river", loud: SOUNDS.river.volume }]);
    expect(audio.sources, "the wind never stopped").toHaveLength(2);
    player.surround(null);
    expect(audio.heard()).toEqual([]);
  });

  it("have strays now and then, until the place is left", async () => {
    const { audio, player } = setUp();
    const crows = () => audio.fetched.length === 0 ? 0 : audio.sources.filter((source) => source.address() === "crow").length;
    player.surround(FIELD);
    await audio.pass(9);
    expect(crows()).toBe(0);
    await audio.pass(26);
    expect(crows()).toBe(3);
    player.surround({ ...FIELD, strays: [] });
    await audio.pass(100);
    expect(crows()).toBe(3);
  });

  it("don't begin where the place was left while they were fetched", async () => {
    const { audio, player } = setUp();
    let letGo = () => {};
    audio.slow = new Promise((resolve) => void (letGo = resolve));
    player.surround(FIELD);
    player.surround(null);
    letGo();
    await settle();
    expect(audio.heard()).toEqual([]);
  });

  it("without a sound that can't be fetched are only warned of", async () => {
    const { audio, player } = setUp();
    const warned = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    audio.missing.add("wind");
    player.surround({ ...FIELD, beds: { wind: 1, "a sound there isn't": 1 } });
    await settle();
    expect(warned).toHaveBeenCalledTimes(1);
    expect(audio.heard()).toEqual([]);
  });
});
