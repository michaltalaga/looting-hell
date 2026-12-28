import { beforeEach, describe, expect, it } from "vitest";
import { WAYS } from "../../../../src/presentation/camp/campMoments";
import type { CampListener, Direction, Way } from "../../../../src/presentation/camp/campMoments";
import { buildingSounds } from "../../../../src/presentation/sound/buildingSounds";
import { SOUND_BOOK } from "../../../../src/themes/lootingHell/soundBook";
import { RecordingPlayer } from "../../support/recordingPlayer";

let player: RecordingPlayer;
let now: number;
let announce: CampListener;

beforeEach(() => {
  player = new RecordingPlayer();
  now = 0;
  announce = buildingSounds(player, () => now);
});

/** A piece strikes, long after the one before. */
const strike = (way: Way, direction: Direction = "up") => {
  now += 10;
  announce({ type: "pieceStrikes", way, direction });
  return player.heard();
};

describe("the sounds of the camp", () => {
  it("are, as a building goes up, those of what each piece is made of: stone, timber, boards and cloth", () => {
    const heard = [strike("rise"), strike("stand"), strike("knock"), strike("hoist")].flat();
    expect(new Set(heard).size).toBe(4);
    expect(strike("lower")).toEqual(strike("stand"));
    expect(strike("kindle")).toEqual([]);
  });

  it("are a button's click as something is picked in the camp", () => {
    announce({ type: "picked" });
    expect(player.heard()).toEqual(["click"]);
  });

  it("are fetched as the work begins, every one of them", () => {
    announce({ type: "workBegins" });
    expect(player.heard()).toEqual([]);
    const all = [...WAYS.flatMap((way) => [...strike(way), ...strike(way, "down")]), "anvil"];
    expect(all.filter((sound) => !player.prepared.has(sound))).toEqual([]);
    expect(all.filter((sound) => !(sound in SOUND_BOOK))).toEqual([]);
  });

  it("don't run together when many pieces land at once", () => {
    for (let piece = 0; piece < 20; piece += 1) {
      announce({ type: "pieceStrikes", way: "knock", direction: "up" });
      now += 0.01;
    }
    const knocks = player.heard().length;
    expect(knocks).toBeGreaterThan(0);
    expect(knocks).toBeLessThan(4);
    announce({ type: "pieceStrikes", way: "rise", direction: "up" });
    expect(player.heard(), "another sound isn't held back").toHaveLength(1);
  });

  it("end on an anvil once it stands", () => {
    announce({ type: "buildingRaised" });
    expect(player.heard()).toEqual(["anvil"]);
  });
});
