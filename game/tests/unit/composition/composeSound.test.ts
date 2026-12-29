// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { previewMuster } from "../../../src/application/queries";
import { SoundOptions } from "../../../src/application/sound/soundOptions";
import { SILENCE } from "../../../src/application/view/soundPlayer";
import { composeSound, hearBattle } from "../../../src/composition/composeSound";
import { composeTactics } from "../../../src/composition/composeTactics";
import { SeededRandom } from "../../../src/infrastructure/random/seededRandom";
import type { TacticsScene, TacticsScreen } from "../../../src/presentation/battle/tactics/tacticsScreen";
import { FakeAudio, settle } from "../presentation/dom/sound/fakeAudio";
import { context, mustered } from "../support/fixtures";
import { meet } from "../support/playedBattle";
import { RecordingPlayer } from "../support/recordingPlayer";

const settings = { read: () => null, write: () => undefined };
type Page = Parameters<typeof composeSound>[0];

/** The test's own page, with a sound engine that makes no sound, in a browser that says this of itself. */
function pageIn(browser: Partial<Navigator>, audio: FakeAudio) {
  let engines = 0;
  const { context: engine, makeElement } = audio.parts({});
  const page = new Proxy(window, {
    get(target, key) {
      if (key === "navigator") return { webdriver: false, userAgent: "Chrome", ...browser };
      if (key === "AudioContext")
        return function() {
          engines += 1;
          return engine;
        };
      if (key === "Audio")
        return function(address: string) {
          return makeElement(address);
        };
      if (key === "fetch") return (address: string) => Promise.resolve({ arrayBuffer: () => Promise.resolve({ address }) });
      const value: unknown = Reflect.get(target, key, target);
      return typeof value === "function" ? (value as (...args: unknown[]) => unknown).bind(target) : value;
    },
    has: (target, key) => key === "AudioContext" || key in target,
  }) as unknown as Page;
  return { page, engines: () => engines };
}

beforeEach(() => void vi.spyOn(document, "hasFocus").mockReturnValue(true));
afterEach(() => vi.restoreAllMocks());

describe("a page's sound", () => {
  it("is silence where a program drives the browser or it has no window: no sound engine is even started", () => {
    for (const browser of [{ webdriver: true }, { userAgent: "HeadlessChrome" }]) {
      const { page, engines } = pageIn(browser, new FakeAudio());
      expect(composeSound(page, new SoundOptions(settings))).toBe(SILENCE);
      expect(engines()).toBe(0);
    }
  });

  it("is played to a person from their first touch, as loud as the options say, and not in the background", async () => {
    const audio = new FakeAudio();
    audio.state = "suspended";
    const { page, engines } = pageIn({}, audio);
    const options = new SoundOptions(settings);
    const player = composeSound(page, options);
    expect(engines()).toBe(1);
    player.music(["music-victory"]);
    expect(audio.heard()).toEqual([]);
    document.body.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    await settle();
    const loud = () => audio.heard()[0]?.loud ?? 0;
    const atFirst = loud();
    expect(atFirst).toBeGreaterThan(0);
    options.change({ master: 100, music: 100 });
    expect(loud()).toBeGreaterThan(atFirst);
    vi.spyOn(document, "hasFocus").mockReturnValue(false);
    window.dispatchEvent(new Event("blur"));
    expect(loud()).toBe(0);
    options.change({ quietInBackground: false });
    expect(loud()).toBeGreaterThan(0);
  });
});

describe("a battle", () => {
  const composed = () => {
    const ctx = context();
    return composeTactics({ roster: previewMuster(ctx, mustered(ctx)).roster, view: { show: () => undefined }, random: new SeededRandom(1), finish: () => undefined });
  };

  it("is silent while it is made ready out of sight, and heard as it opens unless it was left before", async () => {
    const screen = { connect: () => undefined } as unknown as TacticsScreen;
    for (const isLeft of [false, true]) {
      const player = new RecordingPlayer();
      let open = () => {};
      const silence = hearBattle(screen, composed(), player, new Promise((resolve) => (open = resolve)));
      expect(player.places).toEqual([]);
      if (isLeft) silence();
      open();
      await settle();
      expect(player.places.length > 0).toBe(!isLeft);
      silence();
      if (!isLeft) expect(player.places.at(-1)).toBeNull();
    }
  });

  it("is heard from the moment the band comes in, until it is left", () => {
    const player = new RecordingPlayer();
    let scene: TacticsScene | null = null;
    const screen = { connect: (shown: TacticsScene) => void (scene = shown) } as unknown as TacticsScreen;
    const tactics = composed();
    const silence = hearBattle(screen, tactics, player);
    tactics.battle.start();
    meet(tactics.battle);
    expect(player.heard()).toEqual(expect.arrayContaining(["order", "war-cry"]));
    expect(player.places.at(-1)).not.toBeNull();
    scene!.follow?.();
    silence();
    expect(player.pieces.at(-1)?.pieces).toEqual([]);
    expect(player.places.at(-1)).toBeNull();
  });
});
