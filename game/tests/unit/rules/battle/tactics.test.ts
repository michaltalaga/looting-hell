import { describe, expect, it } from "vitest";
import { landBlow } from "../../../../src/application/battle/tactics/landBlow";
import { handleTacticalCommand } from "../../../../src/application/battle/tactics/tacticalCommands";
import type { BattleFighter } from "../../../../src/domain/battle/battleState";
import { followingThrough, swinging } from "../../../../src/domain/battle/blow";
import type { Pace } from "../../../../src/domain/battle/pace";
import type { Point } from "../../../../src/domain/battle/point";
import { seenBy } from "../../../../src/domain/battle/sight";
import type { TacticalCommand } from "../../../../src/domain/battle/tacticalCommand";
import type { TacticalState } from "../../../../src/domain/battle/tacticalState";
import { HexSpace } from "../../../../src/rules/battle/hexSpace";
import { EDGE_AND_FAR_HALF } from "../../../../src/rules/battle/tactics/edgeAndFarHalf";
import { PACES } from "../../../../src/rules/battle/tactics/paces";
import { stepByStep } from "../../../../src/rules/battle/tactics/stepByStepPlayback";
import { charging, flanking } from "../../../../src/rules/battle/tactics/strikeEdges";
import { TacticalAi } from "../../../../src/rules/battle/tactics/tacticalAi";
import { USUAL_PLAYBACK, battleOf, boardOf, fighterOf, obstacleOn, tacticalContext, tacticalOf, weaponOf } from "../../support/battleFixtures";
import { ScriptedRandom } from "../../support/fixtures";
import { SeededRandom } from "../../../../src/infrastructure/random/seededRandom";

const ctx = tacticalContext(new ScriptedRandom([0]));
const { space, tactics } = ctx;
const cell = (x: number, z: number) => space.cellAt({ x, z }) as Point;
const at = (id: string, sideId: string, x: number, z: number, more: Partial<BattleFighter> = {}) => fighterOf(id, sideId, { at: cell(x, z), ...more });
const beside = (spot: Point, towardZ: number) => space.neighbours(spot).find((next) => Math.sign(next.z - spot.z) === Math.sign(towardZ)) as Point;

describe("the standard numbers of a turn-based fight", () => {
  it("starts a fighter with its wounds, at least one", () => {
    expect(tactics.wounds({ move: 4, wounds: 3 })).toBe(3);
    expect(tactics.wounds({ move: 4 })).toBe(1);
  });

  it("walks a hex for each point of Move, at least one", () => {
    expect(tactics.steps(fighterOf("a", "south"))).toBe(4);
    expect(tactics.steps(fighterOf("a", "south", { stats: { move: 0 } }))).toBe(1);
  });

  it("sees enemies near enough with nothing tall between, and none far off", () => {
    const viewer = at("a", "south", 10, 2);
    expect(tactics.sees(viewer, at("x", "north", 10, 8), space)).toBe(true);
    expect(tactics.sees(viewer, at("x", "north", 10, 19), space)).toBe(false);
    const walled = new HexSpace(boardOf({ obstacles: [obstacleOn({ x0: 2, z0: 4, x1: 18, z1: 5 })] }));
    expect(tactics.sees(viewer, at("x", "north", 10, 8), walled)).toBe(false);
  });

  it("hits more often the more a weapon's Strength, edge included, beats the defender's Toughness, within limits", () => {
    const sword = weaponOf("sword", 1, 4, 4, 2, 5);
    const defender = fighterOf("x", "north", { stats: { toughness: 4 } });
    const even = tactics.odds(sword, defender, 0).hitChance;
    expect(tactics.odds(sword, defender, 1).hitChance).toBeGreaterThan(even);
    expect(tactics.odds(sword, defender, -1).hitChance).toBeLessThan(even);
    expect(tactics.odds(sword, fighterOf("y", "north", { stats: { toughness: 3 } }), 0).hitChance).toBeGreaterThan(even);
    expect(tactics.odds(sword, defender, 50).hitChance).toBeLessThan(1);
    expect(tactics.odds(sword, defender, -50).hitChance).toBeGreaterThan(0);
  });

  it("gives every weapon the same chance of a critical hit, never above its chance to hit", () => {
    const defender = fighterOf("x", "north", { stats: { toughness: 4 } });
    const sword = tactics.odds(weaponOf("sword", 1, 4, 4, 2, 5), defender, 0);
    const mallet = tactics.odds(weaponOf("mallet", 1, 3, 5, 2, 5), defender, 0);
    expect(sword.criticalChance).toBe(mallet.criticalChance);
    expect(sword.criticalChance).toBeGreaterThan(0);
    const feeble = tactics.odds(weaponOf("twig", 1, 1, 1, 1, 1), fighterOf("y", "north", { stats: { toughness: 10 } }), 0);
    expect(feeble.criticalChance).toBeLessThanOrEqual(feeble.hitChance);
  });

  it("rolls each attack: a critical takes the weapon's critical damage, a plain hit its damage, a miss nothing", () => {
    const odds = tactics.odds(weaponOf("sword", 1, 3, 4, 2, 5), fighterOf("x", "north", { stats: { toughness: 4 } }), 0);
    const critical = odds.criticalChance / 2;
    const plain = (odds.criticalChance + odds.hitChance) / 2;
    const miss = (odds.hitChance + 1) / 2;
    expect(tactics.strike(odds, new ScriptedRandom([critical, plain, miss]))).toEqual({ hits: 2, criticals: 1, wounds: 5 + 2 });
    expect(tactics.strike(odds, new ScriptedRandom([miss, miss, miss]))).toEqual({ hits: 0, criticals: 0, wounds: 0 });
  });

  it("strikes with bare hands when a fighter carries no weapon, and reaches as far as a weapon's Range, at least the next hex", () => {
    expect(tactics.range(tactics.unarmed)).toBe(1);
    expect(tactics.range(weaponOf("arquebus", 8, 1, 4, 4, 8))).toBe(8);
    expect(tactics.range(weaponOf("odd", 0, 1, 1, 1, 1))).toBe(1);
  });
});

describe("edges a strike gets", () => {
  const defender = at("x", "north", 10, 10);
  const attacker = fighterOf("a", "south", { at: beside(defender.at, -1) });
  const friends = space.neighbours(defender.at).filter((spot) => !space.sameCell(spot, attacker.at));
  const situation = (others: BattleFighter[], walked = 0) => ({ battle: battleOf([attacker, defender, ...others]), attacker, defender, walked, space });

  it("flanks with each other friend next to the defender, two at most, fallen ones not counting", () => {
    expect(flanking(situation([]))).toBe(0);
    expect(flanking(situation([fighterOf("b", "south", { at: friends[0] as Point })]))).toBe(1);
    expect(flanking(situation(friends.slice(0, 4).map((spot, index) => fighterOf(`f${index}`, "south", { at: spot }))))).toBe(2);
    expect(flanking(situation([fighterOf("b", "south", { at: friends[0] as Point, activity: "down" })]))).toBe(0);
    expect(flanking(situation([fighterOf("y", "north", { at: friends[0] as Point })]))).toBe(0);
  });

  it("charges after walking in the same activation", () => {
    expect(charging(situation([], 0))).toBe(0);
    expect(charging(situation([], 2))).toBe(1);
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

  it("takes as long over a strike at any pace", () => {
    expect(new Set(PACES.map((pace) => JSON.stringify(stepByStep(() => pace).strike))).size).toBe(1);
  });

  it("shows a strike for a moment, then the fighter stands idle; fallen fighters stay down", () => {
    const { landsAfter, endsAfter } = USUAL_PLAYBACK.strike;
    const target = fighterOf("x", "north", { activity: "down" });
    const battle = battleOf([swinging(fighterOf("a", "south"), target, 0, USUAL_PLAYBACK.strike), target]);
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

describe("where the sides set up", () => {
  it("puts the first side in its strip along the south edge, and the second anywhere in the north half", () => {
    const board = boardOf();
    const south = EDGE_AND_FAR_HALF.zone(board, space, 0, 3);
    expect(south.length).toBeGreaterThanOrEqual(3);
    for (const spot of south) expect(spot.z).toBeLessThan(4.5);
    const north = EDGE_AND_FAR_HALF.zone(board, space, 1, 3);
    expect(north.length).toBeGreaterThan(south.length);
    for (const spot of north) expect(spot.z).toBeGreaterThanOrEqual(10);
  });

  it("adds the hexes nearest the strip when it holds too few, and has none on a board with no strip", () => {
    const narrow = boardOf({ deployment: [{ x0: 9, z0: 1, x1: 11, z1: 2 }] });
    const zone = EDGE_AND_FAR_HALF.zone(narrow, space, 0, 10);
    expect(zone).toHaveLength(10);
    expect(EDGE_AND_FAR_HALF.zone(boardOf({ deployment: [] }), space, 0, 3)).toEqual([]);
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
    expect(ai.decide(tacticalOf([at("x", "north", 10, 16)], { phase: "deployment", sideToAct: "north" }), "north", ctx)).toBeNull();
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
    const state = tacticalOf([strong, weak, x], { sideToAct: "north", activation: { fighterId: "x", walked: 0, struck: false } });
    expect(ai.decide(state, "north", ctx)).toEqual({ type: "strike", sideId: "north", fighterId: "x", targetId: "b" });
  });

  it("walks toward the nearest enemy it sees, and ends its activation once it has walked", () => {
    const state = tacticalOf([at("a", "south", 10, 4), at("x", "north", 10, 11)], { sideToAct: "north", activation: { fighterId: "x", walked: 0, struck: false } });
    const command = ai.decide(state, "north", ctx) as Extract<TacticalCommand, { type: "walk" }>;
    expect(command.type).toBe("walk");
    expect(space.distance(command.to, cell(10, 4))).toBeLessThan(space.distance(cell(10, 11), cell(10, 4)));
    expect(ai.decide({ ...state, activation: { fighterId: "x", walked: 2, struck: false } }, "north", ctx)).toEqual({ type: "endActivation", sideId: "north" });
  });

  it("seeing nobody, heads for where the other side set up, or else the middle of the board", () => {
    const zone = [cell(2, 2)];
    const state = tacticalOf([at("a", "south", 2, 2), at("x", "north", 18, 18)], { sideToAct: "north", zones: [{ sideId: "south", cells: zone }], activation: { fighterId: "x", walked: 0, struck: false } });
    const command = ai.decide(state, "north", ctx) as Extract<TacticalCommand, { type: "walk" }>;
    expect(command.type).toBe("walk");
    expect(space.distance(command.to, zone[0] as Point)).toBeLessThan(space.distance(cell(18, 18), zone[0] as Point));
    const lost = ai.decide({ ...state, zones: [] }, "north", ctx) as Extract<TacticalCommand, { type: "walk" }>;
    expect(space.distance(lost.to, { x: 10, z: 10 })).toBeLessThan(space.distance(cell(18, 18), { x: 10, z: 10 }));
    const there = tacticalOf([at("a", "south", 2, 2, { activity: "down" }), at("x", "north", 10, 10)], { sideToAct: "north", activation: { fighterId: "x", walked: 0, struck: false } });
    expect(ai.decide(there, "north", ctx)).toEqual({ type: "endActivation", sideId: "north" });
  });

  it("fights a whole battle against another computer to its end", () => {
    const dice = tacticalContext(new SeededRandom(3));
    const south = [at("a", "south", 6, 2), at("b", "south", 10, 2), at("c", "south", 14, 2)];
    const north = [at("x", "north", 6, 18), at("y", "north", 10, 18), at("z", "north", 14, 18)];
    let state: TacticalState = tacticalOf([...south, ...north], { zones: [{ sideId: "south", cells: south.map((one) => one.at) }, { sideId: "north", cells: north.map((one) => one.at) }] });
    for (let turn = 0; turn < 2000 && state.phase === "fighting"; turn += 1) {
      const command = ai.decide(state, state.sideToAct, dice) ?? { type: "endActivation", sideId: state.sideToAct };
      const outcome = handleTacticalCommand(state, command, dice);
      if (!outcome.ok) throw new Error(`refused: ${outcome.refusal.code}`);
      state = landBlow({ ...outcome.state, battle: dice.playback.advance(outcome.state.battle, 60) }, dice).state;
    }
    expect(state.phase).toBe("over");
    expect(state.battle.winner).not.toBeNull();
    const fallen = state.battle.fighters.filter((one) => one.activity === "down");
    expect(fallen.filter((one) => one.sideId !== state.battle.winner)).toHaveLength(3);
    expect(Object.values(state.takedowns).reduce((sum, count) => sum + count, 0)).toBe(fallen.length);
  });
});
