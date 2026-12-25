import { describe, expect, it } from "vitest";
import { afterBattleSounds } from "../../../../src/presentation/sound/afterBattleSounds";
import { RecordingPlayer } from "../../support/recordingPlayer";

function setUp() {
  const player = new RecordingPlayer();
  return { player, announce: afterBattleSounds(player) };
}

describe("the sounds of the screen after a battle", () => {
  it("are ready before the first fate is asked for", () => {
    const { player, announce } = setUp();
    announce({ type: "opened" });
    expect(player.heard()).toEqual([]);
    expect([...player.prepared]).toEqual(expect.arrayContaining(["heartbeat", "fate-told", "bell"]));
  });

  it("are a heart beating ever faster for as long as a fate is awaited", () => {
    const { player, announce } = setUp();
    announce({ type: "fateAwaited", seconds: 2 });
    const beats = player.played.map(({ after }) => after);
    const gaps = beats.slice(1).map((beat, index) => beat - beats[index]!);
    expect(new Set(player.heard())).toEqual(new Set(["heartbeat"]));
    expect(gaps).toEqual(gaps.toSorted((a, b) => b - a));
    expect(beats.at(-1)).toBeLessThan(2);
  });

  it("are a blow as a fate is told, the heart stopped, and a bell only for the dead", () => {
    const { player, announce } = setUp();
    announce({ type: "fateRevealed", fate: "wounded" });
    expect(player.heard()).toEqual(["fate-told"]);
    expect(player.hushed).toEqual(["heartbeat"]);
    announce({ type: "fateRevealed", fate: "dead" });
    expect(player.heard()).toEqual(["fate-told", "bell"]);
  });

  it("stop when the player leaves in the middle of a wait", () => {
    const { player, announce } = setUp();
    announce({ type: "fateAwaited", seconds: 2 });
    announce({ type: "closed" });
    expect(player.hushed).toEqual(["heartbeat"]);
  });
});
