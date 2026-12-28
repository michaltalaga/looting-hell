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
    expect([...player.prepared]).toEqual(expect.arrayContaining(["heartbeat", "soul-leaves", "slam", "bell", "coins", "relic-lands", "level-reached"]));
  });

  it("are one beat of a heart at a time, which stops dead for the dead alone", () => {
    const { player, announce } = setUp();
    announce({ type: "heartBeats" });
    announce({ type: "heartBeats" });
    expect(player.heard()).toEqual(["heartbeat", "heartbeat"]);
    announce({ type: "fateBefalls", fate: "wounded" });
    expect([player.hushed, player.heard()]).toEqual([[], []]);
    announce({ type: "fateBefalls", fate: "dead" });
    expect(player.hushed).toEqual(["heartbeat"]);
  });

  it("are a soul leaving the dead, then a blow as the fate is told, and a bell only for the dead", () => {
    const { player, announce } = setUp();
    announce({ type: "fateBefalls", fate: "dead" });
    expect(player.heard()).toEqual(["soul-leaves"]);
    announce({ type: "fateRevealed", fate: "dead" });
    expect(player.heard()).toEqual(["slam", "bell"]);
    announce({ type: "fateRevealed", fate: "recovered" });
    expect(player.heard()).toEqual(["slam"]);
  });

  it("are what falls into the chest, and a new level", () => {
    const { player, announce } = setUp();
    announce({ type: "lootLands", isCoin: true });
    announce({ type: "lootLands", isCoin: false });
    announce({ type: "levelReached" });
    expect(player.heard()).toEqual(["coins", "relic-lands", "level-reached"]);
  });

  it("are what is thrown onto the pile, heavier for a large thing", () => {
    const { player, announce } = setUp();
    announce({ type: "opened" });
    announce({ type: "findThrownDown", isLarge: true });
    const large = player.heard();
    announce({ type: "findThrownDown", isLarge: false });
    const small = player.heard();
    expect([large.length, small.length]).toEqual([1, 1]);
    expect(large).not.toEqual(small);
    expect([...player.prepared]).toEqual(expect.arrayContaining([...large, ...small]));
  });

  it("stop when the player leaves in the middle of a wait", () => {
    const { player, announce } = setUp();
    announce({ type: "heartBeats" });
    announce({ type: "closed" });
    expect(player.hushed).toEqual(["heartbeat"]);
  });
});
