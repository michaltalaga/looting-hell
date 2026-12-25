import { describe, expect, it } from "vitest";
import { splashSounds } from "../../../../src/presentation/sound/splashSounds";
import { RecordingPlayer } from "../../support/recordingPlayer";

const MUSIC = ["a battle's march"];

function setUp() {
  const player = new RecordingPlayer();
  return { player, announce: splashSounds(player, MUSIC) };
}

describe("the sounds of a battle's splashes", () => {
  it("are a horn over the field, then the battle's music from the deployment on", () => {
    const { player, announce } = setUp();
    announce({ type: "battleBegins", seconds: 4 });
    expect(player.heard()).toEqual(["opening-battle"]);
    expect(player.pieces).toEqual([]);
    announce({ type: "deploymentBegins", seconds: 3 });
    expect(player.heard()).toEqual(["opening-deployment"]);
    expect(player.pieces).toEqual([{ pieces: MUSIC, times: "round" }]);
  });

  it("give way to the battle's music when the opening is skipped", () => {
    const { player, announce } = setUp();
    announce({ type: "battleBegins", seconds: 4 });
    announce({ type: "openingSkipped" });
    expect(player.hushed).toEqual(["opening-battle", "opening-deployment"]);
    expect(player.pieces.at(-1)?.pieces).toEqual(MUSIC);
  });

  it("fall quiet as the last fighter falls, then slam and play the music of whoever won, once", () => {
    for (const [type, music] of [["victory", "music-victory"], ["defeat", "music-defeat"]] as const) {
      const { player, announce } = setUp();
      announce({ type: "lastFall", seconds: 2 });
      expect(player.pieces.at(-1)?.pieces).toEqual([]);
      announce({ type, seconds: 2 });
      expect(player.played.at(-1)?.sound).toBe("slam");
      expect(player.played.at(-1)?.after).toBeGreaterThan(0);
      expect(player.pieces.at(-1)).toEqual({ pieces: [music], times: "once" });
      announce({ type: "leavingField", seconds: 1 });
      expect(player.pieces.at(-1)?.pieces).toEqual([]);
    }
  });

  it("are ready before the battle opens", () => {
    expect([...setUp().player.prepared]).toEqual(expect.arrayContaining(["opening-battle", "opening-deployment", "slam"]));
  });
});
