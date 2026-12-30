import { describe, expect, it } from "vitest";
import type { BattleMoment } from "../../../../../src/application/view/battle/battleToShow";
import type { TacticalSessionEvent } from "../../../../../src/domain/battle/tacticalEvents";
import { begin, FRAME, NOBODY_IN_SIGHT, openedBattle, playOn, unbeatableBand } from "../../../support/playedBattle";

const idsOf = (some: readonly { readonly id: string }[]) => some.map(({ id }) => id);

describe("the picture of a battle", () => {
  it("has those in sight alone, each on their side, and tells of nobody else, but has whoever draws them ready for all", () => {
    const { battle, shown: { battle: shows } } = openedBattle({}, NOBODY_IN_SIGHT);
    const [own, enemies] = ["south", "north"].map((side) => idsOf(battle.state.battle.fighters.filter(({ sideId }) => sideId === side))) as [string[], string[]];
    expect(shows.picture.fighters.map(({ id, side }) => [id, side])).toEqual(own.map((id) => [id, "own"]));
    expect(idsOf(shows.cast.fighters)).toEqual(expect.arrayContaining([...own, ...enemies]));
    begin(battle);
    const met = shows.picture.fighters.filter(({ side }) => side === "enemy");
    expect(idsOf(met)).toEqual(idsOf(battle.shown.fighters.filter(({ sideId }) => sideId === "north")));
    expect(met.length).toBeGreaterThan(0);
  });

  it("changes nothing by being looked at, and goes on only by as much time as it is told", () => {
    const { battle, shown: { battle: shows } } = openedBattle({}, NOBODY_IN_SIGHT);
    const before = battle.state;
    expect(shows.picture).toEqual(shows.picture);
    expect(battle.state).toBe(before);
    shows.goOn(FRAME);
    expect(shows.picture.clock).toBeCloseTo(before.battle.clock + FRAME);
  });

  it("keeps the board, and whoever does nothing, the very same from frame to frame, so that nothing is drawn anew", () => {
    const { shown: { battle: shows } } = openedBattle({}, NOBODY_IN_SIGHT);
    const { board, fighters } = shows.picture;
    shows.goOn(FRAME);
    expect(shows.picture.board).toBe(board);
    expect(shows.picture.fighters[0]).toBe(fighters[0]);
  });

  it("says where a click would lead, whom it would strike and how likely that is, and lights nothing once nothing is pointed at", () => {
    const { battle, shown: { battle: shows } } = openedBattle({ roster: unbeatableBand() });
    playOn(battle, () => battle.highlights.aims.length === 0);
    const [aim] = battle.highlights.aims;
    const pointed = shows.pointAt({ type: "pointAtFighter", fighterId: aim!.fighterId });
    expect(pointed.fighter).toMatchObject({ id: aim!.fighterId, side: "enemy" });
    const [shown] = pointed.aims;
    expect(shown?.fighterId).toBe(aim!.fighterId);
    expect(Number.parseInt(shown!.chance, 10)).toBe(Math.round(aim!.odds.hitChance * 100));
    expect(shown!.details).toContain(aim!.odds.weapon.name);
    expect(shows.pointAt(null).fighter).toBeNull();
  });

  it("has the action points of whoever acts, and how many of them a click where the player points would take", () => {
    const { battle, shown: { battle: shows } } = openedBattle({ roster: unbeatableBand() });
    expect(shows.picture.turn).toBeNull();
    playOn(battle, () => battle.highlights.aims.length === 0);
    const [aim] = battle.highlights.aims;
    const { left, whole, fighterId } = shows.picture.turn!;
    expect(battle.shown.fighters.find(({ id }) => id === fighterId)?.sideId).toBe("south");
    expect(left).toBeLessThanOrEqual(whole);
    expect(shows.pointAt({ type: "pointAtFighter", fighterId: aim!.fighterId })).toMatchObject({ spends: aim!.points, refused: null });
    const spot = battle.highlights.walks.at(-1)!;
    const going = shows.pointAt({ type: "pointAtCell", at: spot });
    expect(going.spends).toBe(going.highlights.way!.points);
    expect(going.spends).toBeGreaterThan(0);
    expect(shows.pointAt(null).spends).toBe(0);
  });
});

describe("what happens in a battle, as whatever shows it is told", () => {
  it("is each blow as it lands with what it came to, who falls and where, and the end", () => {
    const { battle, shown: { battle: shows } } = openedBattle({ roster: unbeatableBand() });
    const events: TacticalSessionEvent[] = [];
    const moments: BattleMoment[] = [];
    battle.listen((event) => events.push(event));
    const stop = shows.listen((moment) => moments.push(moment));
    playOn(battle);
    const of = <T extends BattleMoment["type"]>(type: T) => moments.filter((moment): moment is Extract<BattleMoment, { type: T }> => moment.type === type);
    const rolled = events.filter((event) => event.type === "strikeRolled");
    expect(of("blowLanded")).toEqual(rolled.map(({ attackerId, defenderId, wounds, criticals }) => ({ type: "blowLanded", attackerId, defenderId, wounds, isCritical: criticals > 0 })));
    expect(rolled.length).toBeGreaterThan(0);
    const { fighters } = battle.state.battle;
    const fallen = events.flatMap((event) => (event.type === "fighterDown" ? [event.fighterId] : []));
    expect(of("fighterDown")).toEqual(fallen.map((fighterId) => ({ type: "fighterDown", fighterId, at: fighters.find(({ id }) => id === fighterId)!.at })));
    expect(of("fightEnded").at(-1)?.isFieldClear).toBe(true);
    expect(of("battleWon")).toHaveLength(1);
    stop();
    const told = moments.length;
    battle.handle({ type: "leave" });
    expect(moments).toHaveLength(told);
  });
});
