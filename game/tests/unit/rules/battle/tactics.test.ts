import { describe, expect, it } from "vitest";
import { landBlow } from "../../../../src/application/battle/tactics/landBlow";
import { handleTacticalCommand } from "../../../../src/application/battle/tactics/tacticalCommands";
import type { BattleFighter } from "../../../../src/domain/battle/battleState";
import { lastSideStanding } from "../../../../src/domain/battle/battleState";
import type { StrikeTiming } from "../../../../src/domain/battle/blow";
import { followingThrough, swinging } from "../../../../src/domain/battle/blow";
import type { Pace } from "../../../../src/domain/battle/pace";
import { groundWatchedBy, noticed as noticedIn, watchedTogether } from "../../../../src/domain/battle/noticing";
import type { Point } from "../../../../src/domain/battle/point";
import { METRES_A_STEP } from "../../../../src/domain/battle/point";
import type { StrikeOdds } from "../../../../src/domain/battle/ports/tacticalRules";
import { seenBy } from "../../../../src/domain/battle/sight";
import type { TacticalCommand } from "../../../../src/domain/battle/tacticalCommand";
import type { Deed, TacticalState } from "../../../../src/domain/battle/tacticalState";
import type { Weapon } from "../../../../src/domain/battle/weapon";
import { MISSILES } from "../../../../src/domain/model/missile";
import type { Stats } from "../../../../src/domain/model/stats";
import { FreeSpace } from "../../../../src/rules/battle/free/freeSpace";
import { HexSpace } from "../../../../src/rules/battle/hexSpace";
import { PACES } from "../../../../src/rules/battle/tactics/paces";
import { stepByStep } from "../../../../src/rules/battle/tactics/stepByStepPlayback";
import { ActionPoints } from "../../../../src/rules/battle/tactics/actionPoints";
import { farOff, flanking } from "../../../../src/rules/battle/tactics/strikeEdges";
import { TacticalAi } from "../../../../src/rules/battle/tactics/tacticalAi";
import { AVERAGE, BLADE, USUAL_PLAYBACK, USUAL_STRIKE, battleOf, boardOf, fighterOf, obstacleOn, struckFor, tacticalContext, tacticalOf, weaponOf, walkedBy } from "../../support/battleFixtures";
import { ScriptedRandom } from "../../support/fixtures";
import { SeededRandom } from "../../../../src/infrastructure/random/seededRandom";

const ctx = tacticalContext(new ScriptedRandom([0]));
const { space, tactics } = ctx;
const cell = (x: number, z: number) => space.cellAt({ x, z }) as Point;
const at = (id: string, sideId: string, x: number, z: number, more: Partial<BattleFighter> = {}) => fighterOf(id, sideId, { at: cell(x, z), ...more });
const beside = (spot: Point, towardZ: number) => space.neighbours(spot).find((next) => Math.sign(next.z - spot.z) === Math.sign(towardZ)) as Point;

describe("the standard numbers of a turn-based fight", () => {
  const one = (id: string, stats: Partial<Record<string, number>> = {}, more: Partial<BattleFighter> = {}) => fighterOf(id, id === "a" ? "south" : "north", { stats: { ...AVERAGE, ...stats } as Stats, ...more });
  const sword = weaponOf("sword", { damage: [10, 20] });
  const bow = weaponOf("bow", { reach: 14, damage: [10, 20] });
  const odds = (weapon: Weapon, attacker: BattleFighter, defender: BattleFighter, edge = 0) => tactics.odds(weapon, attacker, defender, edge);

  it("starts a fighter with its wounds, at least one", () => {
    expect(tactics.wounds({ move: 4, wounds: 3 })).toBe(3);
    expect(tactics.wounds({ move: 4 })).toBe(1);
  });

  it("gives a turn a fighter's action points, each as far as their Move, and less far under something heavy", () => {
    expect(tactics.means(one("a"), {})).toEqual({ points: 4, steps: 4 });
    expect(tactics.means(one("a", { points: 6, move: 2 * METRES_A_STEP }), {})).toEqual({ points: 6, steps: 12 });
    const prize = { propId: "chest", name: "a chest", sideId: "south", at: cell(10, 10), carrierId: "a", wayOut: [] };
    const laden = tactics.means(one("a"), { prize });
    expect(laden.points).toBe(4);
    expect(laden.steps).toBeLessThan(4);
  });

  it("sees enemies near enough with nothing tall between, and none far off", () => {
    const viewer = at("a", "south", 10, 2);
    expect(tactics.sees(viewer, at("x", "north", 10, 8), space)).toBe(true);
    expect(tactics.sees(viewer, at("x", "north", 10, 19), space)).toBe(false);
    const walled = new HexSpace(boardOf({ obstacles: [obstacleOn({ x0: 2, z0: 4, x1: 18, z1: 5 })] }));
    expect(tactics.sees(viewer, at("x", "north", 10, 8), walled)).toBe(false);
  });

  it("hits by hand by one's Fight against the other's, edge included, as far from certain as from hopeless at the most", () => {
    const even = odds(sword, one("a"), one("x")).hitChance;
    expect(odds(sword, one("a", { fight: 8 }), one("x", { fight: 8 })).hitChance).toBe(even);
    expect(odds(sword, one("a", { fight: 5 }), one("x")).hitChance).toBeCloseTo(even + 0.1);
    expect(odds(sword, one("a"), one("x", { fight: 5 })).hitChance).toBeCloseTo(even - 0.1);
    expect(odds(sword, one("a"), one("x"), 1).hitChance).toBeCloseTo(even + 0.1);
    expect(odds(sword, one("a", { fight: 10 }), one("x", { fight: 1 }), 5).hitChance).toBeLessThan(1);
    expect(odds(sword, one("a", { fight: 1 }), one("x", { fight: 10 }), -5).hitChance).toBeGreaterThan(0);
  });

  it("hits with a shot by Shoot alone, and by hand by Fight alone", () => {
    const shot = odds(bow, one("a"), one("x")).hitChance;
    expect(odds(bow, one("a", { shoot: 6 }), one("x")).hitChance).toBeGreaterThan(shot);
    expect(odds(bow, one("a", { fight: 9 }), one("x", { fight: 9 })).hitChance).toBe(shot);
    expect(odds(sword, one("a", { shoot: 9 }), one("x")).hitChance).toBe(odds(sword, one("a"), one("x")).hitChance);
  });

  it("has the strong strike harder by hand, not shoot harder", () => {
    const strong = one("a", { strength: 7 });
    expect(odds(sword, one("a"), one("x")).damage).toEqual({ least: 10, most: 20 });
    expect(odds(sword, strong, one("x")).damage).toEqual({ least: 13, most: 26 });
    expect(odds(sword, one("a", { strength: 2 }), one("x")).damage).toEqual({ least: 8, most: 16 });
    expect(odds(bow, strong, one("x")).damage).toEqual({ least: 10, most: 20 });
  });

  it("takes armour off every blow and shot, never all of it, and has its burden make its wearer easier to hit by hand", () => {
    const armoured = one("x", {}, { armour: { armour: 4, burden: 1 } });
    for (const weapon of [sword, bow]) expect(odds(weapon, one("a"), armoured).damage).toEqual({ least: 6, most: 16 });
    expect(odds(sword, one("a"), one("x", {}, { armour: { armour: 15 } })).damage).toEqual({ least: 1, most: 5 });
    expect(odds(sword, one("a"), armoured).hitChance).toBeGreaterThan(odds(sword, one("a"), one("x")).hitChance);
    expect(odds(bow, one("a"), armoured).hitChance).toBe(odds(bow, one("a"), one("x")).hitChance);
  });

  it("rolls a blow once to hit, then for any damage from the least to the most, each as likely", () => {
    const blow = odds(sword, one("a"), one("x"));
    const hit = blow.hitChance / 2;
    expect(tactics.strike(blow, new ScriptedRandom([(blow.hitChance + 1) / 2]))).toBeNull();
    const rolled = Array.from({ length: 11 }, (_, at) => tactics.strike(blow, new ScriptedRandom([hit, (at + 0.5) / 11])));
    expect(rolled).toEqual([10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20]);
  });

  it("strikes with bare hands when a fighter carries no weapon, and reaches as far as a weapon's Range, at least the next hex", () => {
    expect(tactics.range(tactics.unarmed)).toBe(1);
    expect(tactics.range(weaponOf("arquebus", { reach: 8 }))).toBeCloseTo(8);
    expect(tactics.range(weaponOf("odd", { reach: 0 }))).toBe(1);
  });

  it("has each weapon heard as far as it says", () => {
    expect(tactics.loudness(weaponOf("arquebus", { reach: 8, noise: 60 }))).toBeCloseTo(60);
  });
});

describe("which blows are struck", () => {
  const strike = (id: string, points: number, damage: readonly [number, number], hitChance = 0.7): StrikeOdds => ({ weapon: weaponOf(id, { points, damage }), points, hitChance, damage: { least: damage[0], most: damage[1] } });
  const knife = strike("knife", 2, [6, 9]);
  const mallet = strike("mallet", 4, [15, 24]);
  const plan = (woundsLeft: number, points: number, blows = Infinity) => tactics.plan([knife, mallet], woundsLeft, { points, blows });

  it("are those that take the most for the points left, one after the other", () => {
    expect(plan(100, 6)).toMatchObject({ points: 6 });
    expect(plan(100, 6)?.wounds).toBeCloseTo(0.7 * 7.5 + 0.7 * 19.5);
    expect(plan(100, 3)?.first.weapon.id).toBe("knife");
    expect(plan(100, 4, 1)?.first.weapon.id).toBe("mallet");
  });

  it("are the cheapest that do, where somebody has little left to give", () => {
    expect(plan(4, 6)).toMatchObject({ first: knife, points: 2, wounds: 4 });
  });

  it("are none without the points, or once no more blows are allowed", () => {
    expect(plan(100, 1)).toBeNull();
    expect(plan(100, 6, 0)).toBeNull();
  });
});

describe("what a turn's action points allow", () => {
  const points = new ActionPoints();
  const means = { points: 6, steps: 9 };
  const after = (...did: Deed[]) => ({ fighterId: "a", did });

  it("is to walk and strike in any order, for as long as a whole point is left", () => {
    expect(points.stepsLeft(after(), means)).toBe(9);
    expect(points.stepsLeft(after(struckFor(2)), means)).toBe(6);
    expect(points.stepsLeft(after(walkedBy(3), struckFor(2)), means)).toBe(3);
    expect(points.effortLeft(after(walkedBy(3)), means).points).toBe(4);
    expect(points.effortLeft(after(struckFor(2), walkedBy(3), struckFor(2)), means).points).toBe(0);
    expect(points.forbids("strike", after(walkedBy(7)), means)).toBeNull();
    for (const deed of ["walk", "strike", "useDoor"] as const) expect(points.forbids(deed, after(struckFor(6)), means)).toEqual({ code: "nothingLeft" });
  });

  it("takes a whole point for each begun stretch of the way, whose rest may still be walked", () => {
    expect(points.effortLeft(after(walkedBy(1)), means).points).toBe(5);
    expect(points.effortLeft(after(walkedBy(1), walkedBy(0.5)), means).points).toBe(5);
    expect(points.stepsLeft(after(walkedBy(1)), means)).toBe(8);
  });

  it("is one blow, with whatever they have, for whoever attacks before anybody knew", () => {
    const free = { fighterId: "a", did: [], isFree: true };
    expect(points.effortLeft(free, means)).toEqual({ points: 6, blows: 1 });
    expect(points.stepsLeft(free, means)).toBe(0);
    expect(points.forbids("strike", { ...free, did: [struckFor(2)] }, means)).toEqual({ code: "nothingLeft" });
  });

  it("begins the turn with the first step or blow", () => {
    expect([after(), after({ type: "useDoor" }), after(walkedBy(1)), after(struckFor(2))].map((activation) => points.hasBegun(activation))).toEqual([false, false, true, true]);
  });
});

describe("edges a strike gets", () => {
  const defender = at("x", "north", 10, 10);
  const attacker = fighterOf("a", "south", { at: beside(defender.at, -1) });
  const friends = space.neighbours(defender.at).filter((spot) => !space.sameCell(spot, attacker.at));
  const bow = weaponOf("bow", { reach: 14 });
  const situation = (others: BattleFighter[], weapon = BLADE) => ({ battle: battleOf([attacker, defender, ...others]), attacker, defender, weapon, space });

  it("flanks with each other friend next to the defender, fallen ones not counting, and never with a shot", () => {
    const friend = fighterOf("b", "south", { at: friends[0] as Point });
    expect(flanking(situation([]))).toBe(0);
    expect(flanking(situation([friend]))).toBe(1);
    expect(flanking(situation(friends.slice(0, 4).map((spot, index) => fighterOf(`f${index}`, "south", { at: spot }))))).toBe(4);
    expect(flanking(situation([{ ...friend, activity: "down" }]))).toBe(0);
    expect(flanking(situation([fighterOf("y", "north", { at: friends[0] as Point })]))).toBe(0);
    expect(flanking(situation([friend], bow))).toBe(0);
  });

  it("makes a shot the harder the further off its target is, but not one from near, nor a blow", () => {
    const from = (metres: number, weapon = bow) => farOff({ ...situation([], weapon), attacker: { ...attacker, at: { x: defender.at.x, z: defender.at.z - metres } } });
    expect(from(2)).toBeCloseTo(0);
    expect(from(8)).toBeLessThan(from(5));
    expect(from(5)).toBeLessThan(0);
    expect(from(8, BLADE)).toBe(0);
  });
});

describe("playing moves out step by step", () => {
  it("walks a fighter along its way at a steady pace, facing where it goes, until it arrives", () => {
    const start = cell(10, 4);
    const route = [beside(start, 1), beside(beside(start, 1), 1)];
    const battle = battleOf([fighterOf("a", "south", { at: start, route, activity: "walking" })]);
    expect(USUAL_PLAYBACK.busy(battle)).toBe(true);
    const partway = USUAL_PLAYBACK.advance(battle, 0.3);
    const walker = partway.fighters[0] as BattleFighter;
    expect(walker.at.z).toBeGreaterThan(start.z);
    expect(walker.facing.z).toBeGreaterThan(0);
    expect(walker.activity).toBe("walking");
    expect(partway.clock).toBeCloseTo(0.3);
    const arrived = USUAL_PLAYBACK.advance(partway, 10);
    expect((arrived.fighters[0] as BattleFighter).at).toEqual(route[1]);
    expect((arrived.fighters[0] as BattleFighter).activity).toBe("idle");
    expect(USUAL_PLAYBACK.busy(arrived)).toBe(false);
  });

  it("goes as fast as the pace chosen, walking or running, from the moment it is changed", () => {
    const start = cell(10, 4);
    const route = [beside(start, 1), beside(beside(start, 1), 1)];
    let pace = PACES[0] as Pace;
    const playback = stepByStep(() => pace);
    const SECONDS = 0.1;
    let battle = battleOf([fighterOf("a", "south", { at: start, route, activity: playback.gait() })]);
    for (pace of PACES) {
      const before = (battle.fighters[0] as BattleFighter).at;
      battle = playback.advance(battle, SECONDS);
      const { at, activity } = battle.fighters[0] as BattleFighter;
      expect(Math.hypot(at.x - before.x, at.z - before.z), pace.id).toBeCloseTo(pace.speed * SECONDS);
      expect([activity, playback.gait()], pace.id).toEqual([pace.gait, pace.gait]);
    }
  });

  it("leaves a walker facing the way they came, where only what rounding left is between them and the end of it", () => {
    const end = cell(10, 4);
    const facing = { x: 0.6, z: -1 };
    const battle = battleOf([fighterOf("a", "south", { at: { x: end.x, z: end.z + 2e-15 }, facing, route: [end] })]);
    expect(USUAL_PLAYBACK.advance(battle, 0.1).fighters[0]).toMatchObject({ at: end, facing, route: [] });
  });

  it("takes as long over a strike at any pace", () => {
    expect(new Set(PACES.map((pace) => JSON.stringify(stepByStep(() => pace).strike(BLADE, 1)))).size).toBe(1);
  });

  it("has a shot leave the weapon and land the later the further off the target is, and the strike go on until it is seen to land", () => {
    for (const missile of MISSILES) {
      const [near, far] = [1, 8].map((distance) => USUAL_PLAYBACK.strike({ ...BLADE, shoots: missile }, distance)) as [StrikeTiming, StrikeTiming];
      expect(near.shot, missile).toMatchObject({ missile, leavesAfter: far.shot?.leavesAfter });
      expect(near.landsAfter, missile).toBeGreaterThan(near.shot!.leavesAfter);
      expect(far.landsAfter, missile).toBeGreaterThan(near.landsAfter);
      for (const { landsAfter, endsAfter } of [near, far]) expect(endsAfter, missile).toBeGreaterThan(landsAfter);
    }
    expect(USUAL_PLAYBACK.strike(BLADE, 1)).toEqual(USUAL_PLAYBACK.strike(BLADE, 8));
  });

  it("shows a strike for a moment, then the fighter stands idle; fallen fighters stay down", () => {
    const { landsAfter, endsAfter } = USUAL_STRIKE;
    const target = fighterOf("x", "north", { activity: "down" });
    const battle = battleOf([swinging(fighterOf("a", "south"), target, BLADE, 0, USUAL_STRIKE), target]);
    const partway = USUAL_PLAYBACK.advance(battle, landsAfter);
    expect((partway.fighters[0] as BattleFighter).activity).toBe("striking");
    // The battle lands the blow, not the playback: until it has, the strike isn't over.
    expect(USUAL_PLAYBACK.busy(USUAL_PLAYBACK.advance(partway, endsAfter))).toBe(true);
    const landed = { ...partway, fighters: partway.fighters.map((one) => followingThrough(one, partway.clock)) };
    const done = USUAL_PLAYBACK.advance(landed, endsAfter - landsAfter);
    expect((done.fighters[0] as BattleFighter).activity).toBe("idle");
    expect((done.fighters[1] as BattleFighter).activity).toBe("down");
    expect(USUAL_PLAYBACK.busy(done)).toBe(false);
    const stray = USUAL_PLAYBACK.advance(battleOf([fighterOf("a", "south", { activity: "walking" })]), 0.1);
    expect((stray.fighters[0] as BattleFighter).activity).toBe("idle");
  });
});

describe("noticing somebody who comes near", () => {
  const guard = at("x", "north", 10, 10, { facing: { x: 0, z: -1 } });
  const cellsAway = (cells: number, towardZ: number) => {
    let spot = guard.at;
    for (let gone = 0; gone < cells; gone += 1) spot = beside(spot, towardZ);
    return spot;
  };
  const noticed = (cells: number, towardZ: number, on = space) => tactics.notices(guard, cellsAway(cells, towardZ), on);
  const farthest = (towardZ: number) => [6, 5, 4, 3, 2, 1].find((cells) => noticed(cells, towardZ)) ?? 0;

  it("reaches much further ahead than behind", () => {
    expect(farthest(-1)).toBeGreaterThan(farthest(1));
    expect(farthest(1)).toBeGreaterThan(0);
  });

  it("is by sight ahead and by ear behind", () => {
    expect(noticed(farthest(-1), -1)).toBe("seen");
    expect(noticed(farthest(1), 1)).toBe("heard");
  });

  it("goes through no wall", () => {
    const walled = new HexSpace(boardOf({ obstacles: [obstacleOn({ x0: 2, z0: 8, x1: 18, z1: 9 })] }));
    expect(noticed(3, -1)).toBe("seen");
    expect(noticed(3, -1, walled)).toBeNull();
  });

  it("happens wherever the ground is shown as watched, and nowhere else; whoever steals up on them isn't heard", () => {
    const other = at("y", "north", 6, 12, { facing: { x: 1, z: 0 } });
    const board = boardOf({ obstacles: [obstacleOn({ x0: 7, z0: 7, x1: 9, z1: 8 })] });
    const context = { space: new HexSpace(board), tactics, traits: [] };
    const { seen, heard } = watchedTogether([guard, other].map((one) => groundWatchedBy(one, context)));
    expect(Math.min(seen.length, heard.length)).toBeGreaterThan(0);
    const there = (spot: Point, hunts: TacticalState["hunts"] = {}) => noticedIn(tacticalOf([guard, other, fighterOf("a", "south", { at: spot })], { phase: "walking", watches: [["x", "y"]], unaware: ["x", "y"], hunts }), context) !== null;
    const watched = new Set([...seen, ...heard]);
    for (const spot of context.space.cells) expect(there(spot)).toBe(watched.has(spot));
    for (const spot of heard) expect(there(spot, { a: "x" })).toBe(false);
    for (const spot of seen) expect(there(spot, { a: "x" })).toBe(true);
  });
});

describe("what a side sees", () => {
  it("sees the standing enemies any of its standing fighters sees", () => {
    const battle = battleOf([at("a", "south", 10, 2), at("b", "south", 10, 12, { activity: "down" }), at("x", "north", 10, 8), at("y", "north", 10, 15), at("z", "north", 4, 4, { activity: "down" })]);
    expect([...seenBy(battle, "south", space, tactics)]).toEqual(["x"]);
  });

  it("sees whom those of its own who have only just fallen see too, but nobody through the enemy's", () => {
    const battle = battleOf([at("a", "south", 10, 2), at("b", "south", 10, 14, { activity: "down" }), at("x", "north", 10, 8), at("y", "north", 10, 17), at("z", "north", 10, 18, { activity: "down" })]);
    expect([...seenBy(battle, "south", space, tactics)]).toEqual(["x"]);
    expect([...seenBy(battle, "south", space, tactics, new Set(["b", "z"]))]).toEqual(["x", "y"]);
    expect([...seenBy(battle, "north", space, tactics, new Set(["b"]))]).toEqual(["a"]);
  });
});

describe("the computer in a turn-based battle", () => {
  const ai = new TacticalAi();

  it("does nothing out of its turn", () => {
    expect(ai.decide(tacticalOf([at("x", "north", 10, 16)]), "north", ctx)).toBeNull();
    expect(ai.decide(tacticalOf([at("x", "north", 10, 16)], { phase: "walking", sideToAct: "north" }), "north", ctx)).toBeNull();
  });

  it("acts first with its fighter nearest an enemy in sight", () => {
    const state = tacticalOf([at("a", "south", 10, 4), at("x", "north", 2, 18), at("y", "north", 10, 9)], { sideToAct: "north" });
    expect(ai.decide(state, "north", ctx)).toEqual({ type: "activate", sideId: "north", fighterId: "y" });
    expect(ai.decide({ ...state, spent: ["x", "y"] }, "north", ctx)).toBeNull();
  });

  it("strikes the weakest enemy within reach", () => {
    const x = at("x", "north", 10, 10);
    const strong = fighterOf("a", "south", { at: beside(x.at, -1), wounds: 3, woundsLeft: 3 });
    const weak = fighterOf("b", "south", { at: space.neighbours(x.at).find((spot) => !space.sameCell(spot, strong.at)) as Point, wounds: 3, woundsLeft: 1 });
    const state = tacticalOf([strong, weak, x], { sideToAct: "north", activation: { fighterId: "x", did: [] } });
    expect(ai.decide(state, "north", ctx)).toEqual({ type: "strike", sideId: "north", fighterId: "x", targetId: "b" });
  });

  it("walks toward the nearest enemy it sees, and ends its activation once it has walked", () => {
    const state = tacticalOf([at("a", "south", 10, 4), at("x", "north", 10, 11)], { sideToAct: "north", activation: { fighterId: "x", did: [] } });
    const command = ai.decide(state, "north", ctx) as Extract<TacticalCommand, { type: "walk" }>;
    expect(command.type).toBe("walk");
    expect(space.distance(command.to, cell(10, 4))).toBeLessThan(space.distance(cell(10, 11), cell(10, 4)));
    expect(ai.decide({ ...state, activation: { fighterId: "x", did: [walkedBy(2)] } }, "north", ctx)).toEqual({ type: "endActivation", sideId: "north" });
  });

  it("seeing nobody, goes by ear, towards the nearest there is", () => {
    const state = tacticalOf([at("a", "south", 2, 2), at("x", "north", 18, 18)], { sideToAct: "north", activation: { fighterId: "x", did: [] } });
    const command = ai.decide(state, "north", ctx) as Extract<TacticalCommand, { type: "walk" }>;
    expect(command.type).toBe("walk");
    expect(space.distance(command.to, cell(2, 2))).toBeLessThan(space.distance(cell(18, 18), cell(2, 2)));
    const alone = tacticalOf([at("a", "south", 2, 2, { activity: "down" }), at("x", "north", 10, 10)], { sideToAct: "north", activation: { fighterId: "x", did: [] } });
    expect(ai.decide(alone, "north", ctx)).toEqual({ type: "endActivation", sideId: "north" });
  });

  it("goes round a house to somebody behind it, even where that leads away from them at first", () => {
    const board = boardOf({ obstacles: [obstacleOn({ x0: 3, z0: 9, x1: 20, z1: 10 })] });
    const walled = tacticalContext(new ScriptedRandom([0]), board);
    const goal = walled.space.cellAt({ x: 14, z: 7 }) as Point;
    let state = tacticalOf([fighterOf("a", "south", { at: goal }), fighterOf("x", "north", { at: walled.space.cellAt({ x: 14, z: 13 }) as Point })], { sideToAct: "north" });
    const stepsLeft = () => walled.space.reachable(goal, Infinity, { occupied: () => false, stopsAt: () => false }).find(({ to }) => walled.space.sameCell(to, state.battle.fighters[1]?.at as Point))?.steps ?? Infinity;
    for (let turn = 0; turn < 8 && stepsLeft() > 1; turn += 1) {
      const before = stepsLeft();
      state = { ...state, activation: { fighterId: "x", did: [] } };
      const command = ai.decide(state, "north", walled) as Extract<TacticalCommand, { type: "walk" }>;
      state = { ...state, battle: battleOf(state.battle.fighters.map((one) => (one.id === "x" ? { ...one, at: command.to } : one)), { board }) };
      expect(stepsLeft()).toBeLessThan(before);
    }
    expect(stepsLeft()).toBe(1);
  });

  it("strikes somebody right beside it round the corner of a house, whom it sees there, but nobody further round it", () => {
    const board = boardOf({ obstacles: [obstacleOn({ x0: 4, z0: 4, x1: 10, z1: 10 })] });
    const cornered = { ...tacticalContext(new ScriptedRandom([0]), board), space: new FreeSpace(board) };
    const decided = (where: Point) => {
      const state = tacticalOf([fighterOf("a", "south", { at: { x: 9.5, z: 10.4 } }), fighterOf("x", "north", { at: where })], { sideToAct: "north", activation: { fighterId: "x", did: [] } });
      return { sees: [...seenBy(state.battle, "north", cornered.space, tactics)], command: ai.decide(state, "north", cornered) };
    };
    expect(decided({ x: 10.4, z: 9.5 })).toEqual({ sees: ["a"], command: { type: "strike", sideId: "north", fighterId: "x", targetId: "a" } });
    expect(decided({ x: 10.4, z: 8 })).toMatchObject({ sees: [], command: { type: "walk" } });
  });

  it("acts with nobody who knows nothing of the fight", () => {
    const state = tacticalOf([at("a", "south", 10, 4), at("x", "north", 10, 9), at("y", "north", 10, 18)], { sideToAct: "north", unaware: ["x"] });
    expect(ai.decide(state, "north", ctx)).toEqual({ type: "activate", sideId: "north", fighterId: "y" });
  });

  it("fights a whole battle against another computer to its end", () => {
    const dice = tacticalContext(new SeededRandom(3));
    const south = [at("a", "south", 6, 2), at("b", "south", 10, 2), at("c", "south", 14, 2)];
    const north = [at("x", "north", 6, 18), at("y", "north", 10, 18), at("z", "north", 14, 18)];
    let state: TacticalState = tacticalOf([...south, ...north]);
    for (let turn = 0; turn < 2000 && state.phase === "fighting"; turn += 1) {
      const command = ai.decide(state, state.sideToAct, dice) ?? { type: "endActivation", sideId: state.sideToAct };
      const outcome = handleTacticalCommand(state, command, dice);
      if (!outcome.ok) throw new Error(`refused: ${outcome.refusal.code}`);
      state = landBlow({ ...outcome.state, battle: dice.playback.advance(outcome.state.battle, 60) }, dice).state;
    }
    const standing = lastSideStanding(state.battle);
    expect(standing).not.toBeNull();
    const fallen = state.battle.fighters.filter((one) => one.activity === "down");
    expect(fallen.filter((one) => one.sideId !== standing)).toHaveLength(3);
    expect(Object.values(state.takedowns).reduce((sum, count) => sum + count, 0)).toBe(fallen.length);
  });
});
