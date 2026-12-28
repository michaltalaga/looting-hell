import { describe, expect, it } from "vitest";
import { SoundOptions, volumesOf } from "../../../../src/application/sound/soundOptions";
import type { SoundLevels } from "../../../../src/application/view/soundSetting";
import { LOUDEST } from "../../../../src/application/view/soundSetting";

/** Settings kept in memory, or refused as a browser in private mode may. */
function settingsOf(kept: Record<string, string> = {}, refuses = false) {
  const values = new Map(Object.entries(kept));
  return { read: (key: string) => values.get(key) ?? null, write: (key: string, value: string) => (refuses ? undefined : void values.set(key, value)) };
}
const FULL: SoundLevels = { master: LOUDEST, music: LOUDEST, effects: LOUDEST, quietInBackground: true };

describe("the sound options", () => {
  it("are heard from the start, and are remembered once changed", () => {
    const settings = settingsOf();
    const options = new SoundOptions(settings);
    expect(Math.min(options.levels.master, options.levels.music, options.levels.effects)).toBeGreaterThan(0);
    options.change({ music: 35, quietInBackground: false });
    const { master, effects } = options.levels;
    expect(new SoundOptions(settings).levels).toEqual({ master, effects, music: 35, quietInBackground: false });
  });

  it("tell whoever listens what they are now, until it stops listening", () => {
    const options = new SoundOptions(settingsOf());
    const { music } = options.levels;
    const told: SoundLevels[] = [];
    const stop = options.listen((levels) => told.push(levels));
    options.change({ master: 0 });
    options.change({ music: 10 });
    stop();
    options.change({ master: 50 });
    expect(told).toMatchObject([{ master: 0, music }, { master: 0, music: 10 }]);
  });

  it("work for as long as the page is open where the browser keeps nothing", () => {
    const options = new SoundOptions(settingsOf({}, true));
    options.change({ master: 0 });
    options.change({ music: 20 });
    expect(options.levels).toMatchObject({ master: 0, music: 20 });
  });

  it("take a kept volume that makes no sense for one never set", () => {
    const { levels } = new SoundOptions(settingsOf());
    expect(new SoundOptions(settingsOf({ "sound-master": "loud", "sound-music": "250", "sound-effects": "-3" })).levels).toEqual(levels);
  });
});

describe("the volumes that come of them", () => {
  it("are full with every slider at its end, and nothing with the master volume at none", () => {
    expect(volumesOf(FULL, false)).toEqual({ music: 1, effects: 1 });
    expect(volumesOf({ ...FULL, master: 0 }, false)).toEqual({ music: 0, effects: 0 });
  });

  it("multiply: half the music under half the master volume is a quarter, as loud as music at a quarter alone", () => {
    const { music, effects } = volumesOf({ ...FULL, master: 50, music: 50 }, false);
    expect(music).toBeCloseTo(volumesOf({ ...FULL, music: 25 }, false).music);
    expect(effects).toBeCloseTo(volumesOf({ ...FULL, effects: 50 }, false).effects);
    expect(effects).toBeGreaterThan(music);
  });

  it("are nothing in the background, unless the player wants to hear the game there", () => {
    expect(volumesOf(FULL, true)).toEqual({ music: 0, effects: 0 });
    expect(volumesOf({ ...FULL, quietInBackground: false }, true)).toEqual({ music: 1, effects: 1 });
  });
});
