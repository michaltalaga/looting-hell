import { describe, expect, it } from "vitest";
import type { Obstacle } from "../../../../src/domain/battle/board";
import type { BattleFighter, BattleState } from "../../../../src/domain/battle/battleState";
import { findBattleFighter, HOLD } from "../../../../src/domain/battle/battleState";
import type { BattleRules } from "../../../../src/domain/battle/ports/battleRules";
import type { FlowContext } from "../../../../src/domain/battle/ports/battleFlow";
import type { Point } from "../../../../src/domain/battle/point";
import type { RandomSource } from "../../../../src/domain/ports/randomSource";
import { SeededRandom } from "../../../../src/infrastructure/random/seededRandom";
import { FreeSpace } from "../../../../src/rules/battle/freeSpace";
import { MinHeap } from "../../../../src/rules/battle/minHeap";
import { RealTimeFlow } from "../../../../src/rules/battle/realTimeFlow";
import { SimpleAi } from "../../../../src/rules/battle/simpleAi";
import { StandardBattleRules } from "../../../../src/rules/battle/standardBattleRules";
import { chase } from "../../../../src/rules/battle/steps/chase";
import { declareWinner } from "../../../../src/rules/battle/steps/declareWinner";
import { keepApart } from "../../../../src/rules/battle/steps/keepApart";
import { strike } from "../../../../src/rules/battle/steps/strike";
import { walk } from "../../../../src/rules/battle/steps/walk";
import { ScriptedRandom } from "../../support/fixtures";
import { AVERAGE, battleOf, boardOf, fighterOf } from "../../support/battleFixtures";

/** A wall across the board's middle from its west edge, leaving a gap at the east. */
const WALL: Obstacle = { area: { x0: 0, z0: 9, x1: 16, z1: 11 }, height: 2, cover: "heavy", blocksMovement: true };
const LOW_FENCE: Obstacle = { area: { x0: 0, z0: 5, x1: 20, z1: 5.5 }, height: 1, cover: "light", blocksMovement: false };
const rules = new StandardBattleRules();

const contextOn = (obstacles: readonly Obstacle[] = [], random: RandomSource = new SeededRandom(1), battleRules: BattleRules = rules): FlowContext => ({ rules: battleRules, space: new FreeSpace(boardOf({ obstacles })), random });
const fighter = (state: BattleState, id: string) => findBattleFighter(state, id) as BattleFighter;
const pathLength = (from: Point, route: readonly Point[]) => route.reduce((sum, spot, index) => sum + Math.hypot(spot.x - (route[index - 1] ?? from).x, spot.z - (route[index - 1] ?? from).z), 0);

describe("the min heap", () => {
  it("hands out entries smallest priority first", () => {
    const heap = new MinHeap();
    for (const [item, priority] of [[1, 5], [2, 1], [3, 4], [4, 2], [5, 3], [6, 0]]) heap.push(item!, priority!);
    const order: number[] = [];
    while (heap.size > 0) order.push(heap.pop());
    expect(order).toEqual([6, 2, 4, 5, 3, 1]);
  });
});

describe("free space", () => {
  const space = new FreeSpace(boardOf({ obstacles: [WALL, LOW_FENCE] }));

  it("measures straight-line distance", () => {
    expect(space.distance({ x: 0, z: 0 }, { x: 3, z: 4 })).toBe(5);
  });

  it("keeps fighters off walls and the board's edges, but not off what doesn't block", () => {
    expect(space.canStand({ x: 10, z: 10 })).toBe(false);
    expect(space.canStand({ x: 0.1, z: 3 })).toBe(false);
    expect(space.canStand({ x: 10, z: 5.2 })).toBe(true);
    expect(space.canStand({ x: 18, z: 10 })).toBe(true);
  });

  it("finds the nearest spot a fighter may stand on", () => {
    const open = space.nearestOpen({ x: 8, z: 9.2 })!;
    expect(space.canStand(open)).toBe(true);
    expect(open.z).toBeLessThan(9);
    expect(space.nearestOpen({ x: 18, z: 18 })).toEqual({ x: 18, z: 18 });
  });

  it("has nowhere to stand on a board walled over", () => {
    const full = new FreeSpace(boardOf({ obstacles: [{ ...WALL, area: { x0: 0, z0: 0, x1: 20, z1: 20 } }] }));
    expect(full.nearestOpen({ x: 5, z: 5 })).toBeNull();
    expect(full.route({ x: 5, z: 5 }, { x: 6, z: 6 })).toBeNull();
  });

  it("walks straight where nothing is in the way", () => {
    expect(space.route({ x: 2, z: 2 }, { x: 18, z: 3 })).toEqual([{ x: 18, z: 3 }]);
  });

  it("walks round a wall through its gap, without cutting through it", () => {
    const from = { x: 4, z: 7 };
    const route = space.route(from, { x: 4, z: 13 })!;
    expect(route.length).toBeGreaterThan(1);
    expect(route.at(-1)).toEqual({ x: 4, z: 13 });
    expect(route.some((spot) => spot.x > 16)).toBe(true);
    for (const spot of route) expect(space.canStand(spot)).toBe(true);
    // Straightened: far shorter than a walk from cell to cell.
    expect(pathLength(from, route)).toBeLessThan(30);
  });

  it("reaches a spot that is open though the middle of its grid square is not", () => {
    const beside = new FreeSpace(boardOf({ obstacles: [WALL, { ...WALL, area: { x0: 0, z0: 12, x1: 4.6, z1: 16 } }] }));
    const spot = { x: 4.99, z: 14 };
    expect(beside.canStand(spot)).toBe(true);
    expect(beside.route({ x: 4, z: 6 }, spot)?.at(-1)).toEqual(spot);
  });

  it("has no way between two rooms sealed from each other", () => {
    const sealed = new FreeSpace(boardOf({ obstacles: [{ ...WALL, area: { x0: 0, z0: 9, x1: 20, z1: 11 } }] }));
    expect(sealed.route({ x: 4, z: 4 }, { x: 4, z: 16 })).toBeNull();
  });
});

describe("the standard battle rules", () => {
  it("give fighters their wounds, at least one", () => {
    expect(rules.wounds({ ...AVERAGE, wounds: 3 })).toBe(3);
    expect(rules.wounds({ move: 4 })).toBe(1);
  });

  it("make faster fighters walk further, and every fighter reach and strike alike", () => {
    expect(rules.speed(fighterOf("a", "south", { stats: { ...AVERAGE, move: 6 } }))).toBeGreaterThan(rules.speed(fighterOf("b", "south")));
    expect(rules.reach(fighterOf("a", "south"))).toBeGreaterThan(0.7);
    expect(rules.strikeInterval(fighterOf("a", "south"))).toBeGreaterThan(0);
  });

  it("miss or wound by the dice", () => {
    const [a, b] = [fighterOf("a", "south"), fighterOf("b", "north")];
    expect(rules.strike(a, b, 0, new ScriptedRandom([0.99])).result).toBe("missed");
    const landed = rules.strike(a, b, 0, new ScriptedRandom([0]));
    expect(landed.result).toBe("wounded");
    expect(landed.wounds).toBeGreaterThan(0);
  });

  it("wound a tough fighter less often, and a frail one more, but never always nor never", () => {
    const attacker = fighterOf("a", "south");
    const tough = fighterOf("b", "north", { stats: { ...AVERAGE, toughness: 10 } });
    const frail = fighterOf("c", "north", { stats: { ...AVERAGE, toughness: 1 } });
    expect(rules.strike(attacker, tough, 0, new ScriptedRandom([0.05])).result).toBe("wounded");
    expect(rules.strike(attacker, tough, 0, new ScriptedRandom([0.15])).result).toBe("missed");
    expect(rules.strike(attacker, frail, 0, new ScriptedRandom([0.65])).result).toBe("wounded");
    expect(rules.strike(attacker, frail, 0, new ScriptedRandom([0.95])).result).toBe("missed");
  });

  it("land a blow more often with an edge, and less with a handicap", () => {
    const [a, b] = [fighterOf("a", "south"), fighterOf("b", "north")];
    expect(rules.strike(a, b, 0, new ScriptedRandom([0.55])).result).toBe("missed");
    expect(rules.strike(a, b, 1, new ScriptedRandom([0.55])).result).toBe("wounded");
    expect(rules.strike(a, b, -1, new ScriptedRandom([0.45])).result).toBe("missed");
  });

  it("let a bomb hurt less the further off it goes, and not at all beyond its reach", () => {
    expect(rules.blast(0)).toBeGreaterThan(rules.blast(2));
    expect(rules.blast(2)).toBeGreaterThan(0);
    expect(rules.blast(100)).toBe(0);
  });
});

describe("real-time steps", () => {
  it("walk a fighter along its way at its speed, and stand it still when it arrives", () => {
    const context = contextOn();
    const start = battleOf([fighterOf("a", "south", { at: { x: 2, z: 2 }, order: { type: "moveTo", to: { x: 10, z: 2 } }, route: [{ x: 6, z: 2 }, { x: 10, z: 2 }] })]);
    const moving = fighter(walk(start, 1, context).state, "a");
    expect(moving.at.x).toBeCloseTo(2 + rules.speed(moving));
    expect(moving.activity).toBe("moving");
    expect(moving.facing.x).toBeGreaterThan(0);
    const arrived = fighter(walk(start, 60, context).state, "a");
    expect(arrived.at).toEqual({ x: 10, z: 2 });
    expect(arrived).toMatchObject({ activity: "idle", order: HOLD, route: [] });
  });

  it("leave the fallen where they lie", () => {
    const down = fighterOf("a", "south", { activity: "down", route: [{ x: 15, z: 15 }] });
    const state = battleOf([down]);
    for (const step of [walk, chase, strike, keepApart]) expect(fighter(step(state, 1, contextOn()).state, "a")).toEqual(down);
  });

  it("send attackers after their target, and stop them once in reach", () => {
    const context = contextOn([WALL]);
    const target = fighterOf("t", "north", { at: { x: 4, z: 14 } });
    const state = battleOf([fighterOf("a", "south", { at: { x: 4, z: 6 }, order: { type: "attack", targetId: "t" } }), target]);
    const chasing = fighter(chase(state, 0.1, context).state, "a");
    expect(chasing.route.length).toBeGreaterThan(1);
    // A way that still ends near the target is kept.
    expect(chase(battleOf([chasing, target]), 0.1, context).state.fighters[0]).toBe(chasing);
    const close = { ...chasing, at: { x: 4, z: 13.2 } };
    expect(fighter(chase(battleOf([close, target]), 0.1, context).state, "a").route).toEqual([]);
    expect(fighter(walk(battleOf([close, target]), 0.1, context).state, "a").activity).toBe("idle");
  });

  it("find a new way when the target has moved off", () => {
    const context = contextOn();
    const target = fighterOf("t", "north", { at: { x: 15, z: 15 } });
    const stale = fighterOf("a", "south", { at: { x: 2, z: 2 }, order: { type: "attack", targetId: "t" }, route: [{ x: 3, z: 15 }] });
    expect(fighter(chase(battleOf([stale, target]), 0.1, context).state, "a").route.at(-1)).toEqual({ x: 15, z: 15 });
  });

  it("stand attackers down once their target has fallen", () => {
    const state = battleOf([fighterOf("a", "south", { order: { type: "attack", targetId: "t" }, route: [{ x: 1, z: 1 }] }), fighterOf("t", "north", { activity: "down" })]);
    expect(fighter(chase(state, 0.1, contextOn()).state, "a")).toMatchObject({ order: HOLD, route: [] });
  });

  it("strike a target in reach once recovered, and fell it when its wounds run out", () => {
    const wounding = contextOn([], new ScriptedRandom([0]));
    const blow = rules.strike(fighterOf("a", "south"), fighterOf("t", "north"), 0, new ScriptedRandom([0])).wounds;
    const state = battleOf([fighterOf("a", "south", { at: { x: 10, z: 9 }, order: { type: "attack", targetId: "t" } }), fighterOf("t", "north", { at: { x: 10, z: 10 }, wounds: 2 * blow, woundsLeft: 2 * blow })]);
    const first = strike(state, 0.1, wounding);
    expect(first.events).toEqual([{ type: "struck", attackerId: "a", defenderId: "t", result: "wounded" }]);
    expect(fighter(first.state, "t").woundsLeft).toBe(blow);
    expect(fighter(first.state, "a")).toMatchObject({ activity: "striking", recovery: rules.strikeInterval(fighter(first.state, "a")) });
    // Still recovering: no strike yet.
    const resting = strike(first.state, 0.1, wounding);
    expect(resting.events).toEqual([]);
    expect(fighter(resting.state, "a").recovery).toBeLessThan(fighter(first.state, "a").recovery);
    const second = strike(first.state, 10, wounding);
    expect(second.events.map((event) => event.type)).toEqual(["struck", "fighterDown"]);
    expect(fighter(second.state, "t")).toMatchObject({ activity: "down", woundsLeft: 0 });
  });

  it("record a miss without a wound, and let recovery run out away from a target", () => {
    const missing = contextOn([], new ScriptedRandom([0.99]));
    const state = battleOf([fighterOf("a", "south", { at: { x: 10, z: 9 }, order: { type: "attack", targetId: "t" } }), fighterOf("t", "north"), fighterOf("idle", "south", { at: { x: 2, z: 2 }, recovery: 1 })]);
    const result = strike(state, 0.5, missing);
    expect(result.events).toEqual([{ type: "struck", attackerId: "a", defenderId: "t", result: "missed" }]);
    expect(fighter(result.state, "t").woundsLeft).toBe(1);
    expect(fighter(result.state, "idle").recovery).toBe(0.5);
  });

  it("push crowded fighters apart where there is room, and part two on one spot", () => {
    const context = contextOn();
    const state = battleOf([fighterOf("a", "south", { at: { x: 10, z: 10 } }), fighterOf("b", "south", { at: { x: 10.2, z: 10 } }), fighterOf("c", "north", { at: { x: 5, z: 5 } }), fighterOf("d", "north", { at: { x: 5, z: 5 } })]);
    const after = keepApart(state, 0.1, context).state;
    expect(fighter(after, "b").at.x - fighter(after, "a").at.x).toBeGreaterThan(0.2);
    expect(fighter(after, "c").at.x).toBeLessThan(fighter(after, "d").at.x);
    const apart = battleOf([fighterOf("a", "south", { at: { x: 2, z: 2 } }), fighterOf("b", "south", { at: { x: 8, z: 8 } })]);
    expect(keepApart(apart, 0.1, context).state).toBe(apart);
  });

  it("don't push a fighter into a wall", () => {
    const context = contextOn([WALL]);
    const state = battleOf([fighterOf("a", "south", { at: { x: 5, z: 8.6 } }), fighterOf("b", "south", { at: { x: 5, z: 8.4 } })]);
    const after = keepApart(state, 0.1, context).state;
    expect(fighter(after, "a").at).toEqual({ x: 5, z: 8.6 });
    expect(fighter(after, "b").at.z).toBeLessThan(8.4);
  });

  it("declare a winner once only one fielded side still stands, and only then", () => {
    const fighting = battleOf([fighterOf("a", "south"), fighterOf("b", "north")]);
    expect(declareWinner(fighting, 0, contextOn())).toEqual({ state: fighting, events: [] });
    expect(declareWinner(battleOf([fighterOf("a", "south")]), 0, contextOn()).state.winner).toBeNull();
    const won = declareWinner(battleOf([fighterOf("a", "south"), fighterOf("b", "north", { activity: "down" })]), 0, contextOn());
    expect(won.state.winner).toBe("south");
    expect(won.events).toEqual([{ type: "battleWon", sideId: "south" }]);
    // Fighters set down after a win start the fight again.
    expect(declareWinner({ ...won.state, fighters: [...won.state.fighters, fighterOf("c", "north")] }, 0, contextOn()).state.winner).toBeNull();
  });
});

describe("the real-time flow", () => {
  it("lets every side act at any moment", () => {
    expect(new RealTimeFlow([]).sidesToAct(battleOf([]))).toEqual(["south", "north"]);
  });

  it("runs the clock, then its steps in order, gathering their events", () => {
    const seen: string[] = [];
    const flow = new RealTimeFlow([
      (state) => {
        seen.push(`first at ${state.clock}`);
        return { state: { ...state, nextSerial: 99 }, events: [{ type: "sideCleared", sideId: "south" }] };
      },
      (state) => {
        seen.push(`second sees ${state.nextSerial}`);
        return { state, events: [{ type: "battleWon", sideId: "north" }] };
      },
    ]);
    const step = flow.advance(battleOf([]), 0.5, contextOn());
    expect(seen).toEqual(["first at 0.5", "second sees 99"]);
    expect(step.events.map((event) => event.type)).toEqual(["sideCleared", "battleWon"]);
  });
});

describe("the simple AI", () => {
  const knowledge = contextOn();

  it("sends each idle fighter at the nearest standing enemy", () => {
    const state = battleOf([fighterOf("a", "north", { at: { x: 10, z: 18 } }), fighterOf("near", "south", { at: { x: 10, z: 12 } }), fighterOf("far", "south", { at: { x: 10, z: 2 } }), fighterOf("fallen", "south", { at: { x: 10, z: 17 }, activity: "down" })]);
    expect(new SimpleAi().decide(state, "north", knowledge)).toEqual([{ fighterId: "a", order: { type: "attack", targetId: "near" } }]);
  });

  it("leaves fighters that already have a standing target alone", () => {
    const state = battleOf([fighterOf("a", "north", { order: { type: "attack", targetId: "far" } }), fighterOf("near", "south"), fighterOf("far", "south")]);
    expect(new SimpleAi().decide(state, "north", knowledge)).toEqual([]);
  });

  it("stands its fighters down when no enemy is left, once", () => {
    const state = battleOf([fighterOf("a", "north", { order: { type: "moveTo", to: { x: 1, z: 1 } } }), fighterOf("b", "north")]);
    expect(new SimpleAi().decide(state, "north", knowledge)).toEqual([{ fighterId: "a", order: HOLD }]);
  });

  it("thinks only every so often by the battle's clock, and afresh when the battle starts over", () => {
    const ai = new SimpleAi();
    const state = battleOf([fighterOf("a", "north"), fighterOf("b", "south")]);
    expect(ai.decide({ ...state, clock: 5 }, "north", knowledge)).toHaveLength(1);
    expect(ai.decide({ ...state, clock: 5.1 }, "north", knowledge)).toEqual([]);
    expect(ai.decide({ ...state, clock: 5.6 }, "north", knowledge)).toHaveLength(1);
    expect(ai.decide({ ...state, clock: 0 }, "north", knowledge)).toHaveLength(1);
  });
});
