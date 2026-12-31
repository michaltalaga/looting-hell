import { describe, expect, it } from "vitest";
import type { SessionEvent } from "../../../../src/application/campaignSession";
import { CampSounds } from "../../../../src/application/sound/campSounds";
import type { DomainEvent } from "../../../../src/domain/events";
import type { CampaignState, Phase } from "../../../../src/domain/model/campaign";
import { LOOTING_HELL_SOUNDS } from "../../../../src/themes/lootingHell/sounds";
import { RecordingPlayer } from "../../support/recordingPlayer";

const campWith = (building: Readonly<Record<string, number>> = {}, phase: Phase = "camp", fighters: readonly object[] = []) => ({ phase, home: { levels: {}, building }, warband: { fighters } }) as unknown as CampaignState;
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

  it("answer what happens, one after another: gold first, then what comes of it", () => {
    const { player, camp } = setUp();
    camp.hear(changed([{ type: "missionChosen" }, spent(100)] as unknown as DomainEvent[]));
    expect(player.played.map(({ sound }) => sound)).toEqual(["parchment", "coins"]);
    expect(player.played[1]!.after).toBeGreaterThan(player.played[0]!.after);
  });

  it("let the map be heard as it unrolls", () => {
    const { player, camp } = setUp();
    camp.hear(changed([{ type: "wayOpened", levelId: "the-storm" }]));
    expect(player.heard()).toEqual(["parchment"]);
  });

  it("are quiet of the hammers once what was being built is gone", () => {
    const { player, camp } = setUp();
    camp.enter(campWith({ forge: 2 }));
    camp.hear(changed([{ type: "improvementRemoved", improvementId: "forge" }]));
    expect(strays(player)).not.toContain("hammering");
  });

  it("have somebody snore who was put to bed by mistake, but not before it is seen who that is, and until they are gone", () => {
    const { player, camp } = setUp();
    const patients = [{ id: "f1", swappedFor: "fiend" }];
    camp.enter(campWith({}, "aftermath", patients));
    expect(strays(player)).not.toContain("snoring");
    camp.hear(changed([{ type: "phaseChanged", phase: "camp" }], campWith({}, "camp", patients)));
    expect(strays(player)).toContain("snoring");
    camp.hear(changed([{ type: "fighterFetched", fighterId: "f1" }]));
    expect(strays(player)).not.toContain("snoring");
  });

  it("jingle once however many are paid, and say nothing of what happens quietly", () => {
    const { player, camp } = setUp();
    camp.hear(changed([spent(10), spent(12), { type: "ledgerOpened" }]));
    expect(player.heard()).toEqual(["coins"]);
    expect(player.places, "the surroundings stay as they were").toEqual([]);
  });

  it("keep what a battle brought until the player is back, and give no death away", () => {
    const { player, camp } = setUp();
    camp.hear(changed([{ type: "fighterDied", fighterId: "f1" }, spent(80), { type: "improvementFinished", improvementId: "forge", level: 1 }], campWith({}, "aftermath")));
    expect(player.heard()).toEqual([]);
    camp.hear(changed([{ type: "phaseChanged", phase: "camp" }]));
    expect(player.heard()).toEqual(["coins"]);
    camp.hear(changed([{ type: "phaseChanged", phase: "board" }]));
    expect(player.heard()).toEqual([]);
  });

  it("forget what a battle brought once the player goes back to before it", () => {
    const { player, camp } = setUp();
    camp.hear(changed([spent(80)], campWith({}, "aftermath")));
    camp.hear(changed([{ type: "wentBack" }] as unknown as DomainEvent[]));
    expect(player.heard()).toEqual([]);
  });

  it("answer what may not be done", () => {
    const { player, camp } = setUp();
    camp.hear({ type: "commandRefused" } as unknown as SessionEvent);
    expect(player.heard()).toEqual(["refusal"]);
  });
});
