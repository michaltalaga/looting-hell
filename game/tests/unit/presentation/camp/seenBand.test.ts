import { beforeEach, describe, expect, it } from "vitest";
import type { SettingStore } from "../../../../src/domain/ports/settingStore";
import { KeptSeenBand } from "../../../../src/presentation/camp/road/seenBand";

const SEEN = { fallen: { dead: new Set(["f1"]), hurt: new Set(["f2", "f3"]) }, battles: new Set(["b1", "b2"]) };

let kept: Map<string, string>;
let settings: SettingStore;

beforeEach(() => {
  kept = new Map();
  settings = { read: (key) => kept.get(key) ?? null, write: (key, value) => void kept.set(key, value) };
});

describe("what the player saw of the band last", () => {
  it("is still known once the page is loaded anew, of that game alone", () => {
    const first = new KeptSeenBand(settings, "game-1");
    expect(first.band).toBeNull();
    first.band = SEEN;
    expect(new KeptSeenBand(settings, "game-1").band).toEqual(SEEN);
    expect(new KeptSeenBand(settings, "game-2").band).toBeNull();
    first.band = null;
    expect(new KeptSeenBand(settings, "game-1").band).toBeNull();
  });

  it("is known for as long as the page is open in a browser that keeps nothing", () => {
    const seen = new KeptSeenBand({ read: () => null, write: () => undefined }, "game-1");
    seen.band = SEEN;
    expect(seen.band).toEqual(SEEN);
  });

  it("is unknown where something else was written", () => {
    for (const written of ["{", "null", "[]", "3", JSON.stringify({ dead: [], hurt: [] })]) {
      settings = { read: () => written, write: () => undefined };
      expect(new KeptSeenBand(settings, "game-1").band).toBeNull();
    }
  });
});
