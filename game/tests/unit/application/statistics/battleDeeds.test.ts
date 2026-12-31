import { describe, expect, it } from "vitest";
import { deedsIn, NO_DEEDS, together } from "../../../../src/application/statistics/battleDeeds";
import type { TacticalFact } from "../../../../src/domain/battle/tacticalEvents";
import { battleOf, fighterOf, tacticalOf } from "../../support/battleFixtures";
import { begin, openedBattle, playOn } from "../../support/playedBattle";

const OPENING: TacticalFact = { type: "battleOpened", battle: tacticalOf([], { battle: battleOf([fighterOf("a", "south", { wounds: 9, woundsLeft: 9 }), fighterOf("b", "south"), fighterOf("x", "north", { wounds: 5, woundsLeft: 5 })]) }) };
const strike = (attackerId: string, defenderId: string, wounds: number, more: Partial<Extract<TacticalFact, { type: "strikeRolled" }>> = {}): TacticalFact[] => [
  { type: "strikeRolled", attackerId, defenderId, weaponName: "club", attacks: 3, hits: 2, criticals: 1, wounds, ...more },
  { type: "struck", attackerId, defenderId, weaponId: "club", result: wounds > 0 ? "wounded" : "missed", wounds },
];
const deedsOf = (...events: readonly TacticalFact[]) => deedsIn({ sideId: "south", events: [OPENING, ...events] });

describe("what fighters did in a battle", () => {
  it("adds up each one's attacks, hits, damage, steps and the wounds they took", () => {
    const deeds = deedsOf({ type: "walked", fighterId: "a", steps: 2, route: [{ x: 1, z: 1 }] }, { type: "walked", fighterId: "a", steps: 1, route: [{ x: 1, z: 2 }] }, ...strike("a", "x", 2), ...strike("a", "x", 0, { hits: 0, criticals: 0 }), ...strike("x", "a", 4));
    expect(deeds.get("a")).toEqual({ attacks: 6, hits: 2, criticals: 1, damage: 2, felled: 0, suffered: 4, walked: 3 });
  });

  it("counts no step that somebody stopped short of", () => {
    const deeds = deedsOf({ type: "walked", fighterId: "a", steps: 4, route: [{ x: 1, z: 1 }] }, { type: "stoppedShort", by: "a", stops: [{ fighterId: "a", at: { x: 1, z: 0 }, facing: { x: 0, z: 1 }, steps: 3 }] });
    expect(deeds.get("a")).toMatchObject({ walked: 1 });
  });

  it("counts of a blow only the wounds its victim had left, and who felled them", () => {
    const deeds = deedsOf(...strike("a", "x", 3), ...strike("a", "x", 40), { type: "fighterDown", fighterId: "x", by: "a" });
    expect(deeds.get("a")).toMatchObject({ damage: 5, felled: 1 });
  });

  it("counts what bleeding and being sent into something cost, as far as they had it left, but no damage done to a friend", () => {
    const hurt = (fighterId: string, wounds: number, how: "bleeding" | "crashed"): TacticalFact => ({ type: "hurt", fighterId, by: "a", wounds, how });
    const deeds = deedsOf(...strike("a", "x", 1), hurt("x", 2, "crashed"), hurt("b", 1, "crashed"), hurt("x", 40, "bleeding"));
    expect(deeds.get("a")).toMatchObject({ damage: 5, suffered: 0 });
    expect(deeds.get("b")).toMatchObject({ damage: 0, suffered: 1 });
  });

  it("counts nobody's fall to whoever fought in a battle ended by hand", () => {
    expect(deedsOf({ type: "endedByHand", injuries: {} }, { type: "fighterDown", fighterId: "x", by: null }, { type: "battleWon", sideId: "south" }).size).toBe(0);
  });

  it("tells of the campaign's side alone, and of nobody who did nothing", () => {
    expect([...deedsOf(...strike("x", "a", 1)).keys()]).toEqual(["a"]);
    expect(deedsOf().size).toBe(0);
  });

  it("agrees with the report of a battle played to its end", () => {
    const { battle, reports } = openedBattle();
    begin(battle);
    playOn(battle);
    battle.handle({ type: "leave" });
    const [report] = reports;
    const deeds = deedsIn(report?.course ?? expect.fail("Nothing was noted"));
    for (const { fighterId, count } of report?.actions ?? []) expect(deeds.get(fighterId)?.felled).toBe(count);
    const enemies = battle.state.battle.fighters.filter(({ sideId }) => sideId !== battle.sideId);
    expect(together([...deeds.values()]).damage).toBe(enemies.reduce((sum, { wounds, woundsLeft }) => sum + wounds - woundsLeft, 0));
    const mine = battle.state.battle.fighters.filter(({ sideId }) => sideId === battle.sideId);
    for (const { id, wounds, woundsLeft } of mine) expect(deeds.get(id)?.suffered ?? 0).toBe(wounds - woundsLeft);
  });
});

describe("deeds taken together", () => {
  it("are nothing for nobody", () => {
    expect(together([])).toEqual(NO_DEEDS);
  });
});
