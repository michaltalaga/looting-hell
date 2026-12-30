import { describe, expect, it } from "vitest";
import { setUpTactics } from "../../../../src/application/battle/tactics/setUpTactics";
import { FIGHT_OPENS_AFTER } from "../../../../src/application/battle/tactics/computersTurns";
import type { TacticalBattle } from "../../../../src/application/battle/tactics/tacticalBattle";
import { tacticalModel } from "../../../../src/application/battle/tactics/tacticalModel";
import { describeTacticalRefusal } from "../../../../src/application/battle/tactics/whyNot";
import { tacticalReport } from "../../../../src/application/battle/tactics/tacticalReport";
import type { BattleFighter } from "../../../../src/domain/battle/battleState";
import { isStanding } from "../../../../src/domain/battle/battleState";
import type { Point } from "../../../../src/domain/battle/point";
import { metresBetween, partWay } from "../../../../src/domain/battle/point";
import type { Prize } from "../../../../src/domain/battle/prize";
import type { BattleNews, TacticalFact } from "../../../../src/domain/battle/tacticalEvents";
import type { TacticalRefusal } from "../../../../src/domain/battle/tacticalRefusal";
import type { TacticalState } from "../../../../src/domain/battle/tacticalState";
import type { RosterFighter } from "../../../../src/domain/contracts/battleReadyRoster";
import type { BattleReport } from "../../../../src/domain/contracts/battleReport";
import type { Theme } from "../../../../src/domain/model/theme";
import { hexBattlefieldOf } from "../../../../src/composition/battlefieldProviders";
import { SeededRandom } from "../../../../src/infrastructure/random/seededRandom";
import { HexSpace } from "../../../../src/rules/battle/hexSpace";
import { GUARDED_GROUND } from "../../../../src/rules/battle/tactics/guardedGround";
import { StandardTacticalRules } from "../../../../src/rules/battle/tactics/standardTacticalRules";
import { LOOTING_HELL } from "../../../../src/themes/lootingHell/lootingHellTheme";
import { AVERAGE, battleOf, boardOf, fighterOf, GOALS, tacticalContext, tacticalOf, walkedBy, weaponOf } from "../../support/battleFixtures";
import { begin, FRAME, meet, NOBODY_IN_SIGHT, openedBattle, OTHERS_STAY_AWAY, playOn, settle, unbeatableBand, wholeBand } from "../../support/playedBattle";

/** A frame as slow as a screen drawn on the CPU makes, in seconds. */
const SLOW_FRAME = 3;

const open = (seed = NOBODY_IN_SIGHT, theme: Theme = LOOTING_HELL) => openedBattle({ theme }, seed);
const openOnHexes = () => openedBattle({ fields: hexBattlefieldOf(LOOTING_HELL) }, NOBODY_IN_SIGHT);

const mine = (battle: TacticalBattle) => battle.state.battle.fighters.filter((one) => one.sideId === "south");
const theirs = (battle: TacticalBattle) => battle.state.battle.fighters.filter((one) => one.sideId === "north");
/** A spot further in than where the band comes in, where nobody notices them yet. */
const ahead = (battle: TacticalBattle): Point => {
  const [first] = mine(battle) as [BattleFighter];
  return { x: first.at.x, z: first.at.z + 5 };
};
/** The band's first look round: whoever can be seen from the edge already is sighted now, not once the band has set off, which would stop it. */
const lookRound = (battle: TacticalBattle) => battle.frame(FRAME);
/** The nearest spot the one acting can walk to that is a step away: a click nearer than that is one on themselves. */
const aStepAway = ({ highlights: { walks, acting } }: TacticalBattle): Point => walks.find((at) => metresBetween(at, acting as Point) >= 1) as Point;
/** Puts one of the enemy right next to one of the player's fighters, and tells where. */
function putBeside(battle: TacticalBattle, fighter: BattleFighter, enemy: BattleFighter): Point {
  const { session } = battle["deps"];
  const { space } = session.context;
  const next = space.within(fighter.at, 1).find((cell) => space.touches(cell, fighter.at) && !battle.state.battle.fighters.some((one) => space.crowds(one.at, cell))) as Point;
  session["current"] = { ...session.state, battle: { ...session.state.battle, fighters: session.state.battle.fighters.map((one) => (one.id === enemy.id ? { ...one, at: next } : one)) } };
  return next;
}

describe("walking about before a fight", () => {
  it("opens with the roster sent at the edge, everybody picked, the enemy keeping watch, most of them out of sight, and no grid", () => {
    const { battle, view, roster: sent } = open();
    expect(battle.state.phase).toBe("walking");
    expect(view.last.heading).toBe("Unnoticed");
    expect(view.last.fighters.map((card) => card.id)).toEqual(sent.fighters.map((fighter) => fighter.id));
    expect(view.last.fighters.every((card) => card.standing === "waiting" && card.chosen)).toBe(true);
    expect(theirs(battle)).toHaveLength(sent.fighters.length);
    // Whether one of them can be seen from the edge already is up to the dice.
    expect(battle.shown.fighters.length).toBeLessThan(sent.fighters.length + theirs(battle).length / 2);
    expect(battle.highlights).toMatchObject({ hasLines: false, walks: [], targets: [] });
    expect([battle.atRest.size, battle.bound.length]).toEqual([0, 0]);
  });

  it("sends everybody picked where the player clicks, all at once, and shows where they are bound until they are there", () => {
    const { battle, view } = open();
    lookRound(battle);
    battle.handle({ type: "pointAtCell", at: ahead(battle) });
    expect(view.last.fighters.every((card) => card.standing === "underWay")).toBe(true);
    expect(battle.bound).toHaveLength(mine(battle).length);
    const from = mine(battle).map(({ at }) => at);
    battle.frame(1);
    mine(battle).forEach(({ at }, index) => expect(at).not.toEqual(from[index]));
    while (battle.bound.length > 0) battle.frame(FRAME);
    expect(view.last.fighters.every((card) => card.standing === "waiting")).toBe(true);
  });

  it("has the floor of a house followed that those picked are on, however many, and in a fight that of whoever acts", () => {
    const { battle } = open();
    const [first, second] = mine(battle).map(({ id }) => id) as [string, string];
    expect(battle.followed).toEqual(new Set(mine(battle).map(({ id }) => id)));
    battle.handle({ type: "pickFighters", fighterIds: [first, second] });
    expect(battle.selection.size).toBe(0);
    expect([...battle.followed]).toEqual([first, second]);
    begin(battle);
    const acting = battle.state.activation?.fighterId;
    expect([...battle.followed]).toEqual(acting ? [acting] : [...battle.selection]);
  });

  it("picks the fighter clicked alone, adds or drops one with Shift, picks those in a box, and everybody again", () => {
    const { battle, view } = open();
    const [first, second, third] = mine(battle).map(({ id }) => id) as [string, string, string];
    const picked = () => view.last.fighters.filter(({ chosen }) => chosen).map(({ id }) => id).sort();
    battle.handle({ type: "pointAtFighter", fighterId: first });
    expect(picked()).toEqual([first]);
    expect([...battle.selection]).toEqual([first]);
    expect(battle.atRest.size).toBe(mine(battle).length - 1);
    battle.handle({ type: "pointAtFighter", fighterId: second, add: true });
    expect(picked()).toEqual([first, second].sort());
    battle.handle({ type: "chooseFighter", fighterId: first, add: true });
    expect(picked()).toEqual([second]);
    const enemy = theirs(battle)[0]?.id ?? "";
    battle.handle({ type: "pickFighters", fighterIds: [first, third, enemy] });
    expect(picked()).toEqual([first, third].sort());
    battle.handle({ type: "pickFighters", fighterIds: [second], add: true });
    expect(picked()).toEqual([first, second, third].sort());
    // A box with nobody in it changes nothing.
    battle.handle({ type: "pickFighters", fighterIds: [] });
    expect(picked()).toHaveLength(3);
    battle.handle({ type: "pickEverybody" });
    expect(picked()).toHaveLength(mine(battle).length);
    battle.handle({ type: "chooseFighter", fighterId: first });
    battle.handle({ type: "pointAtCell", at: ahead(battle) });
    expect(battle.bound).toHaveLength(1);
  });

  it("lets go of everybody picked: a click sends nobody, whoever is on the way walks on, and the next fighter is still the one after the last", () => {
    const { battle, view } = open();
    lookRound(battle);
    const [first, second] = mine(battle).map(({ id }) => id) as [string, string];
    const picked = () => view.last.fighters.filter(({ chosen }) => chosen).map(({ id }) => id);
    battle.handle({ type: "chooseFighter", fighterId: first });
    battle.handle({ type: "pointAtCell", at: ahead(battle) });
    const bound = battle.bound;
    battle.handle({ type: "letGo" });
    expect(picked()).toEqual([]);
    expect([battle.selection.size, battle.active.size, battle.followed.size]).toEqual([0, 0, 0]);
    const [foe] = theirs(battle) as [BattleFighter];
    for (const intent of [{ type: "pointAtCell", at: { x: ahead(battle).x + 4, z: ahead(battle).z } }, { type: "pointAtFighter", fighterId: foe.id }] as const) {
      battle.considers(intent);
      expect(battle.highlights.pointed).toBeNull();
      battle.handle(intent);
      expect(view.last.notice).toBeNull();
    }
    expect(battle.bound).toEqual(bound);
    battle.handle({ type: "nextFighter" });
    expect(picked()).toEqual([second]);
  });

  it("picks the next fighter after the last one chosen, or the one before, round and round, and passes over the fallen", () => {
    const { battle, view } = open();
    const ids = mine(battle).map(({ id }) => id);
    const [first, second, third, last] = [ids[0], ids[1], ids[2], ids.at(-1)];
    const goOn = (back = false) => {
      battle.handle({ type: "nextFighter", back });
      return view.last.fighters.filter(({ chosen }) => chosen).map(({ id }) => id);
    };
    expect(goOn(true)).toEqual([last]);
    expect(goOn()).toEqual([first]);
    battle.handle({ type: "pointAtFighter", fighterId: second as string });
    expect(goOn()).toEqual([third]);
    expect(goOn(true)).toEqual([second]);
    const session = battle["deps"].session;
    session["current"] = { ...session.state, battle: { ...session.state.battle, fighters: session.state.battle.fighters.map((one) => (one.id === third ? { ...one, activity: "down" } : one)) } };
    expect(goOn()).toEqual([ids[3]]);
  });

  it("stops while the player has paused it, and takes their orders meanwhile", () => {
    const { battle, view } = open();
    lookRound(battle);
    battle.handle({ type: "pause", paused: true });
    expect(view.last.turn).toBe("Paused");
    battle.handle({ type: "pointAtCell", at: ahead(battle) });
    const from = mine(battle).map(({ at }) => at);
    const { clock } = battle.state.battle;
    battle.frame(1);
    expect(mine(battle).map(({ at }) => at)).toEqual(from);
    expect(battle.state.battle.clock).toBe(clock);
    expect(battle.bound).toHaveLength(from.length);
    battle.handle({ type: "pause", paused: false });
    battle.frame(1);
    expect(mine(battle)[0]?.at).not.toEqual(from[0]);
  });

  it("marks the spot pointed at: whoever is picked would go there, or to the nearest one free", () => {
    const { battle, space } = open();
    const pointed = () => battle.highlights.pointed;
    expect(pointed()).toBeNull();
    const at = ahead(battle);
    battle.considers({ type: "pointAtCell", at });
    const spot = pointed();
    expect(spot?.does).toBe("walk");
    expect(space.sameCell(spot?.at as Point, at)).toBe(true);
    const [first, second] = mine(battle) as [BattleFighter, BattleFighter];
    // One who stays has their place; whoever is sent takes one beside it, and that very one is marked.
    battle.handle({ type: "chooseFighter", fighterId: second.id });
    battle.considers({ type: "pointAtCell", at: first.at });
    const beside = pointed()?.at as Point;
    expect(space.crowds(beside, first.at)).toBe(false);
    expect(metresBetween(beside, first.at)).toBeLessThan(2.5);
    battle.handle({ type: "pointAtCell", at: first.at });
    expect(battle.bound).toEqual([beside]);
    battle.considers({ type: "pointAtFighter", fighterId: first.id });
    expect(pointed()).toBeNull();
    battle.considers({ type: "pointAtCell", at });
    battle.handle({ type: "chooseFighter", fighterId: second.id, add: true });
    expect(battle.atRest.size).toBe(mine(battle).length);
    expect(pointed()).toBeNull();
  });

  it("marks no other spot because of an enemy nobody sees", () => {
    const { battle, space } = open();
    const [enemy] = theirs(battle) as [BattleFighter];
    battle.considers({ type: "pointAtCell", at: enemy.at });
    expect(space.sameCell(battle.highlights.pointed?.at as Point, enemy.at)).toBe(true);
    expect(battle.highlights.pointed?.does).toBe("walk");
    battle.considers({ type: "pointAtFighter", fighterId: enemy.id });
    expect(battle.highlights.pointed).toBeNull();
  });

  it("attacks an enemy clicked, once one is in sight", () => {
    const { battle } = open();
    const [first] = mine(battle) as [BattleFighter];
    const [enemy] = theirs(battle) as [BattleFighter];
    battle.handle({ type: "pointAtFighter", fighterId: enemy.id });
    expect(battle.bound).toHaveLength(0);
    putBeside(battle, first, enemy);
    battle.handle({ type: "chooseFighter", fighterId: first.id });
    battle.handle({ type: "pointAtFighter", fighterId: enemy.id });
    expect(battle.state.hunts).toEqual({ [first.id]: enemy.id });
  });

  it("knows whom the player points at, friend or enemy, but no enemy out of sight", () => {
    const { battle } = open();
    const [first] = mine(battle) as [BattleFighter];
    const [enemy] = theirs(battle) as [BattleFighter];
    const pointedAt = (fighterId: string) => {
      battle.considers({ type: "pointAtFighter", fighterId });
      return battle.pointedFighter?.id ?? null;
    };
    expect(battle.pointedFighter).toBeNull();
    expect(pointedAt(first.id)).toBe(first.id);
    expect(pointedAt(enemy.id)).toBeNull();
    putBeside(battle, first, enemy);
    expect(pointedAt(enemy.id)).toBe(enemy.id);
    battle.considers(null);
    expect(battle.pointedFighter).toBeNull();
  });

  it("shows what a click on an enemy would do, where one of those picked can strike them from where they stand", () => {
    const { battle } = open();
    const [first, , , last] = mine(battle) as [BattleFighter, BattleFighter, BattleFighter, BattleFighter];
    const [enemy] = theirs(battle) as [BattleFighter];
    const aimed = () => battle.highlights.aims.map(({ fighterId }) => fighterId);
    putBeside(battle, first, enemy);
    expect(aimed()).toEqual([]);
    battle.considers({ type: "pointAtFighter", fighterId: enemy.id });
    battle.handle({ type: "chooseFighter", fighterId: first.id });
    expect(aimed()).toEqual([enemy.id]);
    const { session } = battle["deps"];
    const unarmed = { ...session.state, arms: {} };
    const far = session.context.space.distance(last.at, enemy.at) > 1;
    session["current"] = unarmed;
    battle.handle({ type: "chooseFighter", fighterId: last.id });
    expect(aimed()).toEqual(far ? [] : [enemy.id]);
    battle.considers({ type: "pointAtFighter", fighterId: first.id });
    expect(aimed()).toEqual([]);
  });

  it("stops the band as an enemy comes in sight, says who it is and how to attack them, and looks at them until the player does something", () => {
    const { battle, view } = open();
    for (let tries = 0; tries < 20 && view.last.newsLine === null; tries += 1) {
      battle.handle({ type: "pointAtCell", at: theirs(battle)[0]?.at as Point });
      for (let passed = 0; passed < 30 && view.last.newsLine === null; passed += FRAME) battle.frame(FRAME);
    }
    const seen = battle.shown.fighters.filter(({ sideId }) => sideId === "north");
    expect(seen.some(({ name }) => view.last.newsLine?.includes(name))).toBe(true);
    expect(view.last.hint).toContain("they would notice you");
    settle(battle, 2);
    for (let passed = 0; passed < 2; passed += FRAME) battle.frame(FRAME);
    expect(battle.state.phase).toBe("walking");
    expect(battle.bound).toHaveLength(0);
    const looksAt = [...battle.selection];
    expect(looksAt.filter((id) => theirs(battle).some((one) => one.id === id)).length).toBeGreaterThan(0);
    expect(looksAt.filter((id) => mine(battle).some((one) => one.id === id))).toHaveLength(1);
    battle.handle({ type: "pickEverybody" });
    expect(battle.selection.size).toBe(0);
  });
});

/** Sends the whole band at the enemy until one of them comes in sight, and lets them come to a stand. */
function sight(battle: TacticalBattle): void {
  const inSight = () => battle.shown.fighters.some(({ sideId }) => sideId === "north");
  for (let tries = 0; tries < 20 && !inSight(); tries += 1) {
    battle.handle({ type: "pointAtCell", at: theirs(battle)[0]?.at as Point });
    for (let passed = 0; passed < 30 && !inSight() && battle.bound.length > 0; passed += FRAME) battle.frame(FRAME);
  }
  expect(inSight()).toBe(true);
  for (let passed = 0; passed < 5; passed += FRAME) battle.frame(FRAME);
  expect(battle.state.phase).toBe("walking");
}

describe("a guard in sight", () => {
  const clockOf = (battle: TacticalBattle) => {
    const { clock } = battle.state.battle;
    battle.frame(1);
    return battle.state.battle.clock - clock;
  };

  it("has time stand still once the band stands, until the player gives an order or has it go on", () => {
    for (const goesOn of [{ type: "pause", paused: false }, { type: "pointAtCell", at: null }] as const) {
      const { battle, view } = open();
      expect(clockOf(battle)).toBeGreaterThan(0);
      sight(battle);
      expect(battle.isPaused).toBe(true);
      expect(clockOf(battle)).toBe(0);
      expect(view.last.newsLine).toContain("still");
      // Choosing who goes is no order yet.
      battle.handle({ type: "chooseFighter", fighterId: mine(battle)[0]?.id as string });
      expect(clockOf(battle)).toBe(0);
      const [first] = mine(battle) as [BattleFighter];
      battle.handle(goesOn.type === "pause" ? goesOn : { type: "pointAtCell", at: { x: first.at.x, z: first.at.z - 2 } });
      expect(battle.isPaused).toBe(false);
      expect(clockOf(battle)).toBeGreaterThan(0);
      expect(view.last.newsLine).not.toContain("still");
    }
  });

  it("is still in sight as time stands still, wherever their round was leading them", () => {
    // In these battles a guard would walk out of sight again while the band comes to a stand.
    for (const [seed, frame] of [[40, 0.3], [49, 0.05], [58, 0.3]] as const) {
      const { battle } = open(seed);
      battle.handle({ type: "pointAtCell", at: theirs(battle)[seed % theirs(battle).length]?.at as Point });
      for (let passed = 0; passed < 60 && !battle.isPaused; passed += frame) battle.frame(frame);
      expect(battle.isPaused).toBe(true);
      expect(battle.shown.fighters.some(({ sideId }) => sideId === "north")).toBe(true);
    }
  });

  it("doesn't stop whoever is on the way to attack one", () => {
    const { battle } = open();
    const enemy = theirs(battle)[0] as BattleFighter;
    battle["deps"].session.dispatch({ type: "attack", sideId: "south", fighterIds: mine(battle).map(({ id }) => id), targetId: enemy.id });
    for (let passed = 0; passed < 60 && battle.state.phase === "walking"; passed += FRAME) {
      battle.frame(FRAME);
      expect(battle.isPaused).toBe(false);
    }
    expect(battle.state.phase).toBe("fighting");
  });

  it("shows the ground they watch while the player points at them or at that ground, or looks the ground over, and only while they are in sight", () => {
    const { battle } = open();
    const watched = () => battle.highlights.watched.seen.length;
    sight(battle);
    const guards = theirs(battle).filter(({ id }) => battle.shown.fighters.some((seen) => seen.id === id));
    const [guard] = guards as [BattleFighter];
    expect(watched()).toBe(0);
    battle.lookOverGround(true);
    const all = watched();
    expect(all).toBeGreaterThan(0);
    expect(battle.highlights.watched).toBe(battle.highlights.watched);
    battle.lookOverGround(false);
    expect(watched()).toBe(0);
    battle.considers({ type: "pointAtFighter", fighterId: guard.id });
    const theirsAlone = watched();
    expect(theirsAlone).toBeGreaterThan(0);
    expect(theirsAlone).toBeLessThanOrEqual(all);
    battle.considers({ type: "pointAtCell", at: { x: guard.at.x + 2 * guard.facing.x, z: guard.at.z + 2 * guard.facing.z } });
    expect(watched()).toBeGreaterThanOrEqual(theirsAlone);
    battle.considers({ type: "pointAtFighter", fighterId: mine(battle)[0]?.id as string });
    expect(watched()).toBe(0);
    battle.lookOverGround(true);
    const { session } = battle["deps"];
    session["current"] = { ...session.state, unaware: [] };
    expect(watched()).toBe(0);
  });

  it("is marked where they were last seen, which the player is told of, until they are seen again or the battle goes back", () => {
    const { battle, view } = openedBattle({ goesBack: true }, NOBODY_IN_SIGHT);
    sight(battle);
    expect(battle.lastSeenAt).toEqual([]);
    battle.handle({ type: "pause", paused: false });
    const seen = theirs(battle).filter(({ id }) => battle.shown.fighters.some((one) => one.id === id));
    const { session } = battle["deps"];
    const before = session.state;
    const away = mine(battle)[0] as BattleFighter;
    const put = (at: (one: BattleFighter) => Point) => {
      session["current"] = { ...session.state, battle: { ...session.state.battle, fighters: session.state.battle.fighters.map((one) => (one.sideId === "north" ? { ...one, at: at(one), route: [] } : one)) } };
      battle.frame(FRAME);
    };
    const corner = session.context.space.cells.reduce((best, cell) => (session.context.space.distance(cell, away.at) > session.context.space.distance(best, away.at) ? cell : best));
    put(() => corner);
    expect(battle.shown.fighters.some(({ sideId }) => sideId === "north")).toBe(false);
    expect(battle.lastSeenAt).toHaveLength(seen.length);
    expect(view.last.hint).toContain("last seen");
    put((one) => before.battle.fighters.find(({ id }) => id === one.id)?.at as Point);
    expect(battle.lastSeenAt).toEqual([]);
    put(() => corner);
    battle.handle({ type: "goBack", to: 1 });
    expect(battle.lastSeenAt).toEqual([]);
  });
});

describe("the two sides meeting", () => {
  it("tells who noticed whom, looks at the two, shows the grid, and gives the player a moment before the enemy moves", () => {
    const { battle, view } = open();
    meet(battle);
    expect(battle.state.phase).toBe("fighting");
    expect(view.last.heading).toBe("Round 1");
    expect(battle.highlights.hasLines).toBe(true);
    const names = [...battle.selection].map((id) => battle.state.battle.fighters.find((one) => one.id === id)?.name ?? "");
    expect(names).toHaveLength(2);
    for (const name of names) expect(view.last.newsLine).toContain(name);
    for (let passed = FRAME; passed < FIGHT_OPENS_AFTER - FRAME; passed += FRAME) battle.frame(FRAME);
    expect(battle.state.activation).toBeNull();
    settle(battle);
    expect(battle.state.spent.length).toBeGreaterThan(0);
  });

  it("doesn't look at those two again once somebody is chosen and let go", () => {
    const { battle } = open();
    begin(battle);
    battle.handle({ type: "nextFighter" });
    expect(battle.selection.size).toBe(1);
    battle.handle({ type: "letGo" });
    expect(battle.selection.size).toBe(0);
  });

  it("can't be paused, and is over once nobody who knows of the band is left: everybody is picked and walks on", () => {
    const { battle, view } = openedBattle({ roster: unbeatableBand() }, OTHERS_STAY_AWAY);
    meet(battle);
    battle.handle({ type: "pause", paused: true });
    expect(battle.isPaused).toBe(false);
    playOn(battle, () => battle.state.phase === "fighting");
    expect(battle.state.phase).toBe("walking");
    expect(battle.state.unaware.length).toBeGreaterThan(0);
    // Said by a sign of its own: the line goes on telling of the last blow.
    expect(view.last.newsLine).toMatch(/strikes|is sent|bleed/u);
    expect(view.last.fighters.filter(({ standing }) => standing !== "down").every(({ chosen }) => chosen)).toBe(true);
    expect(battle.highlights.hasLines).toBe(false);
  });
});

describe("a field with nobody of the enemy left", () => {
  it("is the player's to walk about on, with no time to stop, until they finish the mission, which is then won", () => {
    const { battle, view, reports } = openedBattle({ roster: unbeatableBand() });
    playOn(battle, () => theirs(battle).some(isStanding));
    expect(battle.state).toMatchObject({ phase: "walking", battle: { winner: null } });
    battle.handle({ type: "pause", paused: true });
    expect(battle.isPaused).toBe(false);
    const [first] = mine(battle) as [BattleFighter];
    const goal = theirs(battle)[0]?.at as Point;
    battle.handle({ type: "pointAtCell", at: goal });
    for (let passed = 0; passed < 60; passed += FRAME) battle.frame(FRAME);
    expect(battle.state.phase).toBe("walking");
    expect(mine(battle)[0]?.at).not.toEqual(first.at);
    battle.handle({ type: "leave" });
    expect(reports).toHaveLength(0);
    battle.handle(view.last.finish?.intent ?? expect.fail("The mission can't be finished"));
    expect(view.last.banner?.won).toBe(true);
    battle.handle({ type: "leave" });
    expect(reports[0]?.winnerWarbandId).toBe(reports[0]?.participants[0]?.warbandId);
  });

  it("can't be left as if beaten, nor finished while anybody of the enemy stands", () => {
    const { battle, view } = openedBattle({ roster: unbeatableBand() });
    battle.handle({ type: "finish" });
    expect(battle.state.phase).toBe("walking");
    expect(view.last.notice).not.toBeNull();
    playOn(battle, () => theirs(battle).some(isStanding));
    battle.handle({ type: "retreat" });
    expect(battle.state.retreated).toBeNull();
    expect(battle.state.phase).toBe("walking");
  });
});

describe("a turn-based battle from the muster", () => {
  it("lets the player's fighter walk where they click, what is lit showing where it may", () => {
    const { battle, view } = open();
    begin(battle);
    expect(view.last.turn).toBe("Your turn");
    const walker = mine(battle).find((one) => {
      battle.handle({ type: "chooseFighter", fighterId: one.id });
      return battle.highlights.walks.length > 3;
    }) as BattleFighter;
    expect(view.last.fighters.find((card) => card.id === walker.id)?.status).toBe(`${walker.stats["points"]} of ${walker.stats["points"]} action points`);
    const walks = battle.highlights.walks;
    expect(battle.highlights.acting).toEqual(walker.at);
    const to = walks.at(-1) as Point;
    battle.handle({ type: "pointAtCell", at: to });
    expect(battle.highlights.walks).toHaveLength(0);
    expect(view.last.turn).not.toBe("Your turn");
    settle(battle, 10);
    expect(mine(battle).find((one) => one.id === walker.id)?.at).toEqual(to);
  });

  it("marks the spot pointed at, or the last one on the way there that the one acting gets to, and says why not everybody can be picked", () => {
    const { battle, view, space } = open();
    begin(battle);
    const [first] = mine(battle) as [BattleFighter];
    battle.handle({ type: "chooseFighter", fighterId: first.id });
    const { walks } = battle.highlights;
    const near = aStepAway(battle);
    battle.considers({ type: "pointAtCell", at: near });
    expect(battle.highlights.pointed).toEqual({ at: near, does: "walk" });
    const far = space.cells.findLast((cell) => space.distance(cell, first.at) > 10) as Point;
    battle.considers({ type: "pointAtCell", at: far });
    expect(battle.highlights.pointed?.at).not.toEqual(far);
    expect(walks).toContainEqual(battle.highlights.pointed?.at);
    battle.considers({ type: "pointAtCell", at: first.at });
    expect(battle.highlights.pointed).toBeNull();
    battle.handle({ type: "pickEverybody" });
    expect(view.last.notice).not.toBeNull();
    expect(battle.state.activation?.fighterId).toBe(first.id);
  });

  it("shows hexes only while the player looks the ground over: those closed, and those free of anyone they see; no ground without hexes", () => {
    const seamless = open().battle;
    begin(seamless);
    seamless.lookOverGround(true);
    expect([seamless.highlights.open, seamless.highlights.closed]).toEqual([[], []]);
    const { battle, space } = openOnHexes();
    begin(battle);
    const isIn = (cells: readonly Point[], at: Point) => cells.some((cell) => space.sameCell(cell, at));
    expect([battle.highlights.open, battle.highlights.closed]).toEqual([[], []]);
    battle.lookOverGround(true);
    const { open: free, closed } = battle.highlights;
    expect(closed).toEqual(space.closed);
    expect(closed.length).toBeGreaterThan(0);
    for (const fighter of mine(battle).filter(isStanding)) expect(isIn(free, fighter.at)).toBe(false);
    // An enemy out of sight isn't given away by a gap in the free ground.
    const hidden = battle.state.battle.fighters.filter((one) => !battle.shown.fighters.some((seen) => seen.id === one.id));
    expect(hidden.length).toBeGreaterThan(0);
    for (const enemy of hidden) expect(isIn(free, enemy.at)).toBe(true);
    expect(free).toHaveLength(space.cells.length - battle.shown.fighters.filter(isStanding).length);
    battle.lookOverGround(false);
    expect([battle.highlights.open, battle.highlights.closed]).toEqual([[], []]);
  });

  it("hands the turn to the computer, which acts and hands it back", () => {
    const { battle, view } = open();
    begin(battle);
    const [first] = mine(battle) as [BattleFighter];
    const before = battle.atRest;
    battle.handle({ type: "chooseFighter", fighterId: first.id });
    expect(battle.atRest).toEqual(before);
    battle.handle({ type: "endActivation" });
    expect([...battle.atRest]).toEqual([...before, first.id]);
    expect(battle.state.sideToAct).toBe("north");
    expect(view.last.yourTurn).toBe(false);
    expect(view.last.hint).toContain("enemy");
    settle(battle);
    expect(battle.state.sideToAct).toBe("south");
    expect(battle.state.spent.filter((id) => id.startsWith("rival")).length).toBeGreaterThan(before.size);
    expect(view.last.turn).toBe("Your turn");
  });

  it("makes the next fighter who hasn't acted the one acting, and leaves whoever has begun to act at it", () => {
    const { battle, view } = open();
    begin(battle);
    const ids = mine(battle).map(({ id }) => id);
    const acting = () => view.last.fighters.find(({ standing }) => standing === "acting")?.id;
    /** Those who may act yet, but for the one acting: the enemy may have struck somebody down meanwhile. */
    const ready = () => view.last.fighters.filter(({ standing }) => standing === "ready").map(({ id }) => id);
    battle.handle({ type: "nextFighter" });
    battle.handle({ type: "nextFighter" });
    expect(acting()).toBe(ids[1]);
    battle.handle({ type: "endActivation" });
    expect(acting()).toBeUndefined();
    settle(battle);
    const [before, after] = [ready().filter((id) => ids.indexOf(id) < 1).at(-1), ready().find((id) => ids.indexOf(id) > 1)];
    battle.handle({ type: "nextFighter" });
    expect(acting()).toBe(after);
    battle.handle({ type: "nextFighter", back: true });
    expect(acting()).toBe(before);
    battle.handle({ type: "pointAtCell", at: aStepAway(battle) });
    settle(battle);
    const walked = acting();
    battle.handle({ type: "nextFighter" });
    expect(acting()).toBe(walked);
  });

  it("has nobody down as having acted once a new round begins", () => {
    const { battle } = open();
    begin(battle);
    playOn(battle, () => battle.state.round === 1);
    expect(battle.state.round).toBe(2);
    expect(battle.atRest.size).toBeLessThan(battle.state.battle.fighters.length / 2);
    for (const id of battle.atRest) expect(battle.state.spent).toContain(id);
  });

  it("keeps the computer's pace in time, not in frames: one slow frame lets it make several moves", () => {
    const { battle } = open();
    begin(battle);
    const [first] = mine(battle) as [BattleFighter];
    battle.handle({ type: "chooseFighter", fighterId: first.id });
    battle.handle({ type: "endActivation" });
    battle.frame(SLOW_FRAME);
    const rivals = battle.state.battle.fighters.filter((one) => one.sideId === "north");
    expect((battle.state.activation?.did.length ?? 0) > 0 || rivals.some((one) => one.route.length > 0) || battle.state.spent.some((id) => id.startsWith("rival"))).toBe(true);
  });

  it("shows the player's turn once the computer's strike has played out, even when one slow frame plays all of it out", () => {
    const { battle, view } = open();
    begin(battle);
    const [first, second] = mine(battle) as [BattleFighter, BattleFighter];
    const { session } = battle["deps"];
    // An enemy right next to one of the player's fighters: the computer acts with it and strikes at once.
    const enemy = theirs(battle).find(({ id }) => !battle.state.unaware.includes(id) && !battle.state.spent.includes(id)) as BattleFighter;
    putBeside(battle, first, enemy);
    battle.handle({ type: "chooseFighter", fighterId: second.id });
    battle.handle({ type: "endActivation" });
    battle.frame(SLOW_FRAME);
    expect(battle.shown.fighters.find((one) => one.id === enemy.id)?.activity).toBe("striking");
    expect(battle["told"].news).not.toMatchObject({ attackerId: enemy.id });
    expect(view.last.turn).toBe("Watch them move");
    // They strike for as long as they have the points for it.
    const mostFrames = 10;
    for (let frames = 0; frames < mostFrames && battle.state.sideToAct === "north"; frames += 1) battle.frame(SLOW_FRAME);
    expect(battle["told"].news).toMatchObject({ type: "strikeRolled", attackerId: enemy.id });
    expect(session.busy).toBe(false);
    expect(battle.state.sideToAct).toBe("south");
    expect(view.last.turn).toBe("Your turn");
  });

  it("tells the player why a click can't be done", () => {
    const { battle, view, space } = open();
    begin(battle);
    const [first, second] = mine(battle) as [BattleFighter, BattleFighter];
    battle.handle({ type: "chooseFighter", fighterId: first.id });
    const shut = space.closed.find((cell) => !space.cells.some((other) => metresBetween(cell, other) < 1)) as Point;
    battle.handle({ type: "pointAtCell", at: shut });
    expect(view.last.notice).toBe("That is out of reach.");
    battle.handle({ type: "pointAtCell", at: aStepAway(battle) });
    settle(battle, 5);
    battle.handle({ type: "pointAtFighter", fighterId: second.id });
    expect(view.last.notice).toBe("Another fighter is acting: end its activation first.");
  });

  it("strikes an enemy in sight next to the fighter acting, when clicked or where they stand is", () => {
    const { battle, view } = open();
    begin(battle);
    const [first] = mine(battle) as [BattleFighter];
    const enemy = theirs(battle)[0] as BattleFighter;
    const next = putBeside(battle, first, enemy);
    battle.handle({ type: "chooseFighter", fighterId: first.id });
    expect(battle.highlights.targets).toContainEqual(next);
    // The tag over the enemy offers the strike of the fighter's best weapon, with its chance to hit.
    const aim = battle.highlights.aims.find(({ fighterId }) => fighterId === enemy.id);
    expect(battle.state.arms[first.id]?.map((weapon) => weapon.id)).toContain(aim?.odds.weapon.id);
    expect(aim?.odds.hitChance).toBeGreaterThan(0);
    for (const pointing of [{ type: "pointAtCell", at: next }, { type: "pointAtFighter", fighterId: enemy.id }] as const) {
      battle.considers(pointing);
      expect(battle.highlights.pointed).toEqual({ at: next, does: "strike" });
    }
    const told = view.last.newsLine;
    battle.handle({ type: "pointAtCell", at: next });
    // What the strike did is told once its blow lands.
    expect(view.last.newsLine).toBe(told);
    settle(battle, 1);
    expect(view.last.newsLine).toContain(aim?.odds.weapon.name);
    const points = first.stats["points"] ?? 0;
    expect(view.last.fighters.find(({ id }) => id === first.id)?.status).toBe(`${points - (aim?.odds.points ?? 0)} of ${points} action points`);
  });

  it("ends when the player retreats, and hands the camp a report once they leave the field", () => {
    const { battle, view, reports, roster: sent } = open();
    battle.handle({ type: "leave" });
    expect(reports).toHaveLength(0);
    meet(battle);
    battle.handle({ type: "retreat" });
    expect(battle.state.phase).toBe("over");
    expect(view.last.banner?.title).toBe("Defeat");
    expect(view.last.banner?.detail).toBe("You left the field.");
    expect(view.last.retreat).toBeNull();
    battle.handle({ type: "leave" });
    battle.handle({ type: "leave" });
    expect(reports).toHaveLength(1);
    const report = reports[0] as BattleReport;
    expect(report.winnerWarbandId).toBe("rival");
    expect(report.fighters.map((result) => result.fighterId)).toEqual(sent.fighters.map((fighter) => fighter.id));
    expect(report.fighters.every((result) => result.takenOut === null)).toBe(true);
  });

  it("speeds through moves the player can't see", () => {
    const { battle } = open();
    begin(battle);
    const session = battle["deps"].session;
    const { tactics, space } = session.context;
    const further = ({ x, z }: Point) => ({ x: x + 1, z });
    const isSeenAt = (one: BattleFighter, at: Point) => mine(battle).some((watcher) => tactics.sees(watcher, { ...one, at }, space));
    // One who comes in sight on the way there is looked at from there on.
    const hidden = theirs(battle).find((one) => [0, 0.25, 0.5, 0.75, 1].every((share) => !isSeenAt(one, partWay(one.at, further(one.at), share)))) as BattleFighter;
    session["current"] = { ...session.state, battle: battleOf(session.state.battle.fighters.map((one) => (one.id === hidden.id ? { ...one, route: [further(one.at)], activity: "walking" as const } : one)), { board: session.state.battle.board, sides: session.state.battle.sides }) };
    battle.frame(FRAME);
    expect(session.busy).toBe(false);
  });

  it("shows whoever walks into sight from where they come in sight, not only once they have got where they go", () => {
    const { battle } = open();
    begin(battle);
    const { session } = battle["deps"];
    const [hidden, ...others] = theirs(battle).filter((one) => !battle.shown.fighters.includes(one)) as [BattleFighter, ...BattleFighter[]];
    const [target] = mine(battle) as [BattleFighter];
    const beside = putBeside(battle, target, hidden);
    const farOff = { x: target.at.x, z: target.at.z + 40 };
    const walkers = new Map([[hidden.id, { at: farOff, route: [beside], activity: "walking" as const }]]);
    session["current"] = { ...session.state, battle: { ...session.state.battle, fighters: session.state.battle.fighters.filter(({ id }) => !others.some((one) => one.id === id)).map((one) => ({ ...one, route: [], ...walkers.get(one.id) })) } };
    const inSight = () => battle.shown.fighters.find(({ id }) => id === hidden.id);
    expect(inSight()).toBeUndefined();
    const isSeenAt = (at: Point) => mine(battle).some((watcher) => session.context.tactics.sees(watcher, { ...hidden, at }, session.context.space));
    const way = Array.from({ length: 1000 }, (_, step) => partWay(farOff, beside, step / 1000));
    const comesInSight = way.find(isSeenAt) as Point;
    expect(metresBetween(comesInSight, beside)).toBeGreaterThan(3);
    for (let frames = 0; frames < 20 && !inSight(); frames += 1) battle.frame(FRAME);
    const seenAt = inSight()?.at as Point;
    expect(metresBetween(seenAt, comesInSight)).toBeLessThan(0.5);
    // From there on they walk before the player's eyes, at the pace of all others.
    battle.frame(FRAME);
    expect(metresBetween(inSight()?.at as Point, seenAt)).toBeLessThan(1);
  });

  it("draws the rival from another warband type, and from the same one when the theme has no other", () => {
    const { battle } = open();
    expect(battle.state.battle.sides[1]?.warbandTypeId).not.toBe(battle.state.battle.sides[0]?.warbandTypeId);
    const lone = { ...LOOTING_HELL, warbandTypes: LOOTING_HELL.warbandTypes.filter((type) => type.id === wholeBand().warbandTypeId) };
    const same = open(5, lone).battle;
    expect(same.state.battle.sides[1]?.warbandTypeId).toBe(same.state.battle.sides[0]?.warbandTypeId);
    const fighter = same.state.battle.fighters[0] as BattleFighter;
    expect(same.kindOf(fighter)).not.toBeNull();
    expect(same.kindOf({ ...fighter, recruitId: "nobody" })).toBeNull();
  });
});

describe("the report of a turn-based battle", () => {
  const sent = wholeBand();
  const [a, b] = sent.fighters as [RosterFighter, RosterFighter];
  const facts = { id: "r1", goals: GOALS, roster: sent, sideId: "south", opponent: { warbandId: "rival", name: "The rival", rating: 50 }, opponentSideId: "north", currencyId: "coin", currencyPerTakedown: 10 };
  const ended = (winner: string | null, more = {}) => tacticalOf([fighterOf(a.id, "south", { activity: "down" }), fighterOf(b.id, "south"), fighterOf("rival-1", "north", { activity: "down" })], { phase: "over", round: 3, takedowns: { [b.id]: 2 }, battle: battleOf([fighterOf(a.id, "south", { activity: "down" }), fighterOf(b.id, "south"), fighterOf("rival-1", "north", { activity: "down" })], { winner }), ...more });

  it("says who won, who fell to whom, who felled how many, and the loot carried off for them", () => {
    const report = tacticalReport(ended("south"), facts);
    expect(report.winnerWarbandId).toBe(sent.warbandId);
    expect(report.rounds).toBe(3);
    expect(report.participants.map((one) => one.warbandId)).toEqual([sent.warbandId, "rival"]);
    expect(report.participants[1]?.fighterIds).toEqual(["rival-1"]);
    expect(report.fighters.find((result) => result.fighterId === a.id)?.takenOut).toEqual({ by: "The rival" });
    expect(report.fighters.find((result) => result.fighterId === b.id)?.takenOut).toBeNull();
    expect(report.actions).toEqual([{ warbandId: sent.warbandId, fighterId: b.id, kind: "takedown", count: 2 }]);
    expect(report.loot).toEqual([{ warbandId: sent.warbandId, items: [{ lootId: "coin", amount: 20 }] }]);
  });

  it("names the opponent the winner when it won, nobody on a draw, and carries no loot without a currency", () => {
    expect(tacticalReport(ended("north"), facts).winnerWarbandId).toBe("rival");
    expect(tacticalReport(ended(null), facts).winnerWarbandId).toBeNull();
    expect(tacticalReport(ended("south"), { ...facts, currencyId: null }).loot[0]?.items).toEqual([]);
  });

  it("holds all that led there; not of a battle gone on for too long to keep", () => {
    const opening: TacticalFact = { type: "battleOpened", battle: tacticalOf([]) };
    const passed: TacticalFact = { type: "activationEnded", fighterId: a.id, next: "north" };
    expect(tacticalReport(ended("south"), facts, [opening, passed]).course).toEqual({ sideId: "south", events: [opening, passed] });
    expect(tacticalReport(ended("south"), facts, [opening, ...Array.from({ length: 20_000 }, () => passed)]).course).toBeUndefined();
    expect(tacticalReport(ended("south"), facts).course).toBeUndefined();
  });
});

describe("setting a turn-based battle up", () => {
  const board = boardOf();
  const space = new HexSpace(board);
  const side = (id: string) => ({ id, name: id, warbandTypeId: "mob" });
  const band = (prefix: string, count: number) => Array.from({ length: count }, (_, index) => ({ id: `${prefix}${index}`, name: `${prefix}${index}`, recruitId: "rioter", stats: { ...AVERAGE, wounds: 2 }, weapons: [weaponOf(`${prefix}-club`, { damage: [1, 3] })] }));

  const setUp = (plan = GUARDED_GROUND) => setUpTactics({ board, space, plan, tactics: new StandardTacticalRules(), random: new SeededRandom(2), intruders: { side: side("south"), fighters: band("a", 3) }, guards: { side: side("north"), fighters: band("x", 5) } });

  it("puts everybody on a hex of their own, whole and armed: those who come in awake, the others on watch in groups", () => {
    const state = setUp();
    expect(state).toMatchObject({ phase: "walking", round: 0, unaware: ["x0", "x1", "x2", "x3", "x4"] });
    expect(state.battle.fighters.map(({ id }) => id)).toEqual(["a0", "a1", "a2", "x0", "x1", "x2", "x3", "x4"]);
    expect(new Set(state.battle.fighters.map((one) => `${one.at.x},${one.at.z}`)).size).toBe(8);
    expect(state.watches.flat()).toEqual(state.unaware);
    expect(state.watches.length).toBeGreaterThan(1);
    expect(state.battle.fighters.every((one) => one.wounds === 2 && isStanding(one))).toBe(true);
    expect(state.arms["a1"]?.map((weapon) => weapon.id)).toEqual(["a-club"]);
    expect(state.arms["x4"]?.map((weapon) => weapon.id)).toEqual(["x-club"]);
  });

  it("leaves out fighters there is no room for", () => {
    const [first, second] = space.cells as [Point, Point];
    const state = setUp({ entrance: () => [first], watches: () => [{ posts: [{ at: second, facing: { x: 0, z: -1 } }], round: [] }], wayOut: () => [], prize: () => null });
    expect(state.battle.fighters.map(({ id }) => id)).toEqual(["a0", "x0"]);
    expect(state.watches).toEqual([["x0"]]);
  });
});

describe("the turn-based battle's words", () => {
  const context = tacticalContext(new SeededRandom(1));

  it("has a sentence for every refusal", () => {
    const refusals: TacticalRefusal[] = [
      { code: "wrongPhase" },
      { code: "notYourTurn" },
      { code: "enemyStanding" },
      { code: "stillMoving" },
      { code: "nobodySent" },
      { code: "notInFight", fighterId: "a" },
      { code: "alreadyActed", fighterId: "a" },
      { code: "anotherActing", fighterId: "a" },
      { code: "notActing", fighterId: "a" },
      { code: "alreadyBegun", fighterId: "a" },
      { code: "tooFar" },
      { code: "tooFewPoints", needs: 3 },
      { code: "nothingLeft" },
    ];
    const sentences = refusals.map(describeTacticalRefusal);
    expect(new Set(sentences).size).toBe(refusals.length);
  });

  it("names the victor, and how many enemies are in sight", () => {
    const won = tacticalOf([fighterOf("a", "south")], { phase: "over", battle: battleOf([fighterOf("a", "south")], { winner: "south" }) });
    const snapshot = { state: won, sideId: "south", seen: new Set<string>(), picked: new Set<string>(), paused: false, busy: false, turnLeft: "1 of 4 action points", context, kinds: LOOTING_HELL.warbandTypes, notice: null, news: null };
    const model = tacticalModel(snapshot);
    expect(model.banner?.title).toBe("Victory");
    expect(model.banner?.won).toBe(true);
    expect(model.heading).toBe("The battle is over");
    expect(model.actions).toEqual([]);
    expect(model.fighters[0]?.standing).toBe("stood");
    expect(tacticalModel({ ...snapshot, state: { ...won, retreated: "south" } }).fighters[0]?.status).toBe("Left the field");
    const fighting = tacticalOf([fighterOf("a", "south"), fighterOf("x", "north")], { activation: { fighterId: "a", did: [walkedBy(3)] } });
    const seeing = tacticalModel({ ...snapshot, state: fighting, seen: new Set(["x"]) });
    expect(seeing.enemiesLabel).toBe("1 enemy in sight");
    expect(seeing.fighters[0]?.status).toBe(snapshot.turnLeft);
    expect(tacticalModel({ ...snapshot, state: fighting, busy: true }).turn).toBe("Watch them move");
    expect(tacticalModel({ ...snapshot, state: { ...fighting, sideToAct: "north" } }).turn).toBe("The enemy's turn");
    const walking = { ...snapshot, state: tacticalOf([fighterOf("a", "south"), fighterOf("x", "north")], { phase: "walking" }) };
    expect(tacticalModel(walking).hint).toContain("pick them");
    expect(tacticalModel({ ...walking, picked: new Set(["a"]) }).hint).toContain("where they are to go");
    const arms = { a: [{ ...weaponOf("Bow", { reach: 14, damage: [4, 5] }), shoots: "arrow" as const }] };
    const sighting = { ...walking, picked: new Set(["a"]), seen: new Set(["x"]) };
    expect(tacticalModel(sighting).hint).toContain("they would notice you");
    expect([sighting, { ...sighting, state: { ...sighting.state, arms } }].map((one) => tacticalModel(one).hint.includes("shoots from afar"))).toEqual([false, true]);
    expect([tacticalModel(walking), tacticalModel({ ...walking, picked: new Set(["a"]) }), seeing].map(({ pickEverybody }) => pickEverybody?.enabled)).toEqual([true, false, undefined]);
    expect([false, true].map((paused) => tacticalModel({ ...walking, paused }).actions.map(({ intent }) => intent))).toEqual([[{ type: "pause", paused: true }], [{ type: "pause", paused: false }]]);
  });

  it("offers to finish the mission only once nobody of the enemy is left, and then neither to retreat nor to stop time", () => {
    const [own, enemy] = [fighterOf("a", "south"), fighterOf("x", "north")];
    const prize = { propId: "strongbox", name: "the strongbox", sideId: "south", at: { x: 10, z: 10 }, carrierId: null, wayOut: [] };
    const told = (fighters: readonly BattleFighter[], more: Partial<TacticalState>) => tacticalModel({ state: tacticalOf(fighters, { ...more, battle: battleOf(fighters, { prize }) }), sideId: "south", seen: new Set<string>(), picked: new Set(["a"]), paused: false, busy: false, turnLeft: "4 of 4 action points", context, kinds: LOOTING_HELL.warbandTypes, notice: null, news: null });
    const down = { activity: "down", woundsLeft: 0 } as const;
    const taken = told([own, { ...enemy, ...down }], { phase: "walking" });
    expect([taken.finish?.intent, taken.finish?.enabled, taken.retreat, taken.actions, taken.banner]).toEqual([{ type: "finish" }, true, null, [], null]);
    // What they came for isn't theirs yet.
    expect(taken.goal).toContain(prize.name);
    const before = [told([own, enemy], { phase: "walking", unaware: ["x"] }), told([own, enemy], {}), told([{ ...own, ...down }, enemy], { phase: "over" }), told([own, { ...enemy, ...down }], { phase: "over" })];
    expect(before.map(({ finish }) => finish)).toEqual([null, null, null, null]);
    expect(before.slice(0, 2).every(({ retreat, goal, heading, hint }) => retreat && goal && goal !== taken.goal && heading !== taken.heading && hint !== taken.hint)).toBe(true);
  });

  it("has a card for each enemy in sight and standing, which picks nobody, and tells who of them knows of the band", () => {
    const fallen = fighterOf("fallen", "north", { activity: "down", woundsLeft: 0 });
    const state = tacticalOf([fighterOf("a", "south"), fighterOf("knows", "north"), fighterOf("asleep", "north"), fighterOf("hidden", "north"), fallen], { unaware: ["asleep", "hidden"], sideToAct: "north", activation: { fighterId: "knows", did: [] } });
    const { enemies, fighters } = tacticalModel({ state, sideId: "south", seen: new Set(["knows", "asleep", "fallen"]), picked: new Set<string>(), paused: false, busy: false, turnLeft: "4 of 4 action points", context, kinds: LOOTING_HELL.warbandTypes, notice: null, news: null });
    expect(enemies.map(({ id, standing, chosen, intent }) => [id, standing, chosen, intent])).toEqual([["knows", "acting", true, null], ["asleep", "unaware", false, null]]);
    const alarmed = tacticalModel({ state: { ...state, alarms: [{ who: ["asleep"], from: { x: 1, z: 1 } }] }, sideId: "south", seen: new Set(["asleep"]), picked: new Set<string>(), paused: false, busy: false, turnLeft: "4 of 4 action points", context, kinds: LOOTING_HELL.warbandTypes, notice: null, news: null });
    expect(alarmed.enemies.map(({ standing }) => standing)).toEqual(["alarmed"]);
    // How far an enemy may still walk is theirs to know.
    expect(enemies[0]?.status).not.toContain("4");
    expect(fighters.map(({ id, standing }) => [id, standing])).toEqual([["a", "ready"]]);
  });

  it("tells the player what they came for and who has it, and how the battle was won with it", () => {
    const prize = { propId: "strongbox", name: "the strongbox", sideId: "south", at: { x: 10, z: 10 }, carrierId: null, wayOut: [] };
    const fighters = [fighterOf("a", "south"), fighterOf("b", "south"), fighterOf("x", "north")];
    const told = (more: Partial<Prize>, state: Partial<TacticalState> = {}, winner: string | null = null, news: BattleNews | null = null) => tacticalModel({ state: tacticalOf(fighters, { phase: "walking", ...state, battle: battleOf(fighters, { prize: { ...prize, ...more }, winner }) }), sideId: "south", seen: new Set<string>(), picked: new Set<string>(), paused: false, busy: false, turnLeft: "4 of 4 action points", context, kinds: LOOTING_HELL.warbandTypes, notice: null, news });
    const [lying, carried] = [told({}), told({ carrierId: "a" }, {}, null, { type: "prizeTaken", fighterId: "a" })];
    expect(lying.goal).toContain(prize.name);
    expect(carried.goal).toContain(prize.name);
    expect(carried.goal).not.toBe(lying.goal);
    expect(carried.fighters.map(({ status }) => status.includes(prize.name))).toEqual([true, false]);
    expect(carried.newsLine).toContain(prize.name);
    const over = [told({ carrierId: "a", carriedOut: true }, { phase: "over" }, "south"), told({}, { phase: "over" }, "south")];
    expect(over.map(({ goal, banner }) => [goal, banner?.won, banner?.detail.includes(prize.name)])).toEqual([[null, true, true], [null, true, false]]);
    expect(told({ sideId: "north" }).goal).toBeNull();
  });

  it("counts all who are in sight by the time the band stands", () => {
    const state = tacticalOf([fighterOf("Anna", "south"), fighterOf("Hans", "north"), fighterOf("Jörg", "north")], { phase: "walking" });
    const news: BattleNews = { type: "sighted", by: "Anna", whom: ["Hans"], ways: [] };
    const line = (awaitsOrder: boolean) => tacticalModel({ state, sideId: "south", seen: new Set(["Hans", "Jörg"]), picked: new Set<string>(), paused: awaitsOrder, awaitsOrder, busy: false, turnLeft: "0 of 4 action points", context, kinds: LOOTING_HELL.warbandTypes, notice: null, news }).newsLine;
    expect(line(false)).toMatch(/^Hans in sight\.$/u);
    expect(line(true)).toMatch(/^Hans and 1 more in sight\. .*still/u);
  });

  it("has a line for each piece of news", () => {
    const state = tacticalOf([fighterOf("Anna", "south"), fighterOf("Hans", "north"), fighterOf("Jörg", "north")]);
    const line = (news: BattleNews) => tacticalModel({ state, sideId: "south", seen: new Set<string>(), picked: new Set<string>(), paused: false, busy: false, turnLeft: "0 of 4 action points", context, kinds: LOOTING_HELL.warbandTypes, notice: null, news }).newsLine ?? "";
    const cause = { type: "noticed", by: "Hans", whom: "Anna" } as const;
    expect(line({ type: "fightBegan", cause, aware: ["Hans"], places: [] })).toMatch(/Hans.*Anna/u);
    expect(line({ type: "fightBegan", cause: { type: "attacked", by: "Anna", whom: "Hans" }, aware: ["Hans"], places: [] })).toMatch(/Anna.*Hans/u);
    expect(line({ type: "sighted", by: "Anna", whom: ["Hans"], ways: [] })).toMatch(/^Hans in sight\.$/u);
    expect(line({ type: "sighted", by: "Anna", whom: ["Hans", "Jörg"], ways: [] })).toMatch(/^Hans and 1 more in sight\.$/u);
    expect(line({ type: "joinedFight", cause, aware: ["Hans"] })).not.toContain("more");
    expect(line({ type: "joinedFight", cause, aware: ["Hans", "Jörg"] })).toContain("1 more");
  });

  it("lists each fighter's weapons, and says what the last strike did", () => {
    const state = tacticalOf([fighterOf("a", "south"), fighterOf("x", "north", { activity: "down", woundsLeft: 0 })], { arms: { a: [weaponOf("Cleaver"), weaponOf("Knife")] } });
    const snapshot = { state, sideId: "south", seen: new Set<string>(), picked: new Set<string>(), paused: false, busy: false, turnLeft: "1 of 4 action points", context, kinds: LOOTING_HELL.warbandTypes, notice: null, news: null };
    expect(tacticalModel(snapshot).fighters[0]?.weapons.map(({ name }) => name)).toEqual(["Cleaver", "Knife"]);
    expect(tacticalModel(snapshot).newsLine).toBeNull();
    const strike = { type: "strikeRolled" as const, attackerId: "a", defenderId: "x", weaponName: "Cleaver", attacks: 1, hits: 1, criticals: 0, wounds: 6 };
    const line = tacticalModel({ ...snapshot, news: strike }).newsLine ?? "";
    expect(line).toContain("Cleaver");
    expect(line).toContain("x falls");
    // How many wounds is shown beside whoever has them.
    expect(line).not.toMatch(/wound/u);
    const missed = tacticalModel({ ...snapshot, news: { ...strike, defenderId: "a", hits: 0, wounds: 0 } }).newsLine ?? "";
    expect(missed).toContain("miss");
    expect(missed).not.toContain("falls");
  });

  it("says of a strike that others heard it, and who only where they are in sight", () => {
    const state = tacticalOf([fighterOf("a", "south"), fighterOf("x", "north"), fighterOf("Hans", "north")]);
    const news = { type: "strikeRolled", attackerId: "a", defenderId: "x", weaponName: "Cleaver", attacks: 1, hits: 0, criticals: 0, wounds: 0 } as const;
    const line = (heardBy: string | null, seen: readonly string[] = []) => tacticalModel({ state, sideId: "south", seen: new Set(seen), picked: new Set<string>(), paused: false, busy: false, turnLeft: "0 of 4 action points", context, kinds: LOOTING_HELL.warbandTypes, notice: null, news, heardBy }).newsLine ?? "";
    expect(line(null)).not.toContain("heard");
    expect(line("Hans")).toContain("heard");
    expect(line("Hans")).not.toContain("Hans");
    expect(line("Hans", ["Hans"])).toMatch(/Hans heard/u);
  });
});
