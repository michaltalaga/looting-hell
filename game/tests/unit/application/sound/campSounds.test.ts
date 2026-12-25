import { describe, expect, it } from "vitest";
import type { SessionEvent } from "../../../../src/application/campaignSession";
import { CampSounds } from "../../../../src/application/sound/campSounds";
import type { DomainEvent } from "../../../../src/domain/events";
import type { CampaignState } from "../../../../src/domain/model/campaign";
import { LOOTING_HELL_SOUNDS } from "../../../../src/themes/lootingHell/sounds";
import { RecordingPlayer } from "../../support/recordingPlayer";

const campWith = (building: Readonly<Record<string, number>> = {}) => ({ home: { levels: {}, building } }) as unknown as CampaignState;
const changed = (events: readonly DomainEvent[], state = campWith()) => ({ type: "stateChanged", state, step: { events } }) as unknown as SessionEvent;
const spent = (amount: number): DomainEvent => ({ type: "fundsSpent", amount, reason: "wages", subjectId: null }) as DomainEvent;
const RAISED: DomainEvent = { type: "improvementRaised", improvementId: "forge", level: 1, missionsToBuild: 2 };

function setUp() {
  const player = new RecordingPlayer();
  return { player, camp: new CampSounds(player, LOOTING_HELL_SOUNDS) };
}
const strays = (player: RecordingPlayer) => player.places.at(-1)?.strays.map(({ sound }) => sound) ?? [];

describe("the camp's sounds", () => {
  it("are its music, going round, and what is always heard there", () => {
    const { player, camp } = setUp();
    camp.enter(campWith());
    expect(player.pieces).toEqual([{ pieces: LOOTING_HELL_SOUNDS.music.camp, times: "round" }]);
    expect(player.places).toEqual([LOOTING_HELL_SOUNDS.camp]);
    expect(player.prepared).toContain("coins");
  });

  it("have hammers for as long as a building goes up", () => {
    const { player, camp } = setUp();
    camp.enter(campWith({ forge: 2 }));
    expect(strays(player)).toEqual(expect.arrayContaining(["hammering", "sawing"]));
    camp.hear(changed([{ type: "improvementFinished", improvementId: "forge", level: 1 }]));
    expect(strays(player)).not.toContain("hammering");
    camp.hear(changed([RAISED], campWith({ forge: 2 })));
    expect(strays(player)).toContain("hammering");
  });

  it("answer what happens, one after another: gold first, then the hammers it pays for", () => {
    const { player, camp } = setUp();
    camp.hear(changed([spent(100), RAISED]));
    expect(player.played.map(({ sound }) => sound)).toEqual(["coins", "hammering"]);
    expect(player.played[1]!.after).toBeGreaterThan(player.played[0]!.after);
  });

  it("jingle once however many are paid, and say nothing of what happens quietly", () => {
    const { player, camp } = setUp();
    camp.hear(changed([spent(10), spent(12), { type: "ledgerOpened" }]));
    expect(player.heard()).toEqual(["coins"]);
    expect(player.places, "the surroundings stay as they were").toEqual([]);
  });

  it("answer what may not be done", () => {
    const { player, camp } = setUp();
    camp.hear({ type: "commandRefused" } as unknown as SessionEvent);
    expect(player.heard()).toEqual(["refusal"]);
  });
});
