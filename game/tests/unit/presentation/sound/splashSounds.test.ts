import { describe, expect, it } from "vitest";
import { splashSounds } from "../../../../src/presentation/sound/splashSounds";
import { RecordingPlayer } from "../../support/recordingPlayer";

const MUSIC = ["a battle's march"];
const OPENINGS = ["bell", "chant", "blow"].map((sound) => ({ battle: `${sound} over the field`, deployment: `${sound} over the deployment` }));

/** The sounds of battles one after another, the first of which opens as this roll of the dice says (from 0 to 1). */
function setUp({ roll = 0, openings = OPENINGS } = {}) {
  const player = new RecordingPlayer();
  const nextBattle = splashSounds(player, { openings, music: { camp: [], battle: MUSIC } }, { next: () => roll });
  /** What the next battle opens to, seen to its end. */
  const opening = () => {
    const announce = nextBattle();
    announce({ type: "battleBegins", seconds: 4 });
    announce({ type: "deploymentBegins", seconds: 3 });
    return player.heard();
  };
  return { player, nextBattle, opening };
}

describe("the sounds of a battle's splashes", () => {
  it("are an opening's first sound over the field, then its second and the battle's music with the deployment", () => {
    const { player, nextBattle } = setUp();
    const announce = nextBattle();
    announce({ type: "battleBegins", seconds: 4 });
    expect(player.heard()).toEqual(["bell over the field"]);
    expect(player.pieces).toEqual([]);
    announce({ type: "deploymentBegins", seconds: 3 });
    expect(player.heard()).toEqual(["bell over the deployment"]);
    expect(player.pieces).toEqual([{ pieces: MUSIC, times: "round" }]);
  });

  it("take turns from battle to battle, beginning with any of the openings", () => {
    const inTurn = OPENINGS.map(({ battle, deployment }) => [battle, deployment]);
    const [bell, chant, blow] = inTurn;
    const first = setUp({ roll: 0 });
    expect([1, 2, 3, 4].map(() => first.opening())).toEqual([bell, chant, blow, bell]);
    const last = setUp({ roll: 0.99 });
    expect([1, 2, 3, 4].map(() => last.opening())).toEqual([blow, bell, chant, blow]);
  });

  it("give way to the battle's music when the opening is skipped", () => {
    const { player, nextBattle } = setUp();
    const announce = nextBattle();
    announce({ type: "battleBegins", seconds: 4 });
    announce({ type: "openingSkipped" });
    expect(player.hushed).toEqual(["bell over the field", "bell over the deployment"]);
    expect(player.pieces.at(-1)?.pieces).toEqual(MUSIC);
  });

  it("are the battle's music alone where the theme has no openings", () => {
    const { player, opening } = setUp({ openings: [] });
    expect(opening()).toEqual([]);
    expect(player.pieces.at(-1)?.pieces).toEqual(MUSIC);
  });

  it("fall quiet as the last fighter falls, then slam and play the music of whoever won, once", () => {
    for (const [type, music] of [["victory", "music-victory"], ["defeat", "music-defeat"]] as const) {
      const { player, nextBattle } = setUp();
      const announce = nextBattle();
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

  it("are ready before the battle opens, and only those of its own opening", () => {
    const { player, nextBattle } = setUp();
    nextBattle();
    expect([...player.prepared].sort()).toEqual(["bell over the deployment", "bell over the field", "slam"]);
  });
});
