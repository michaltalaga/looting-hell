import { describe, expect, it } from "vitest";
import type { BattleCommand, BattleContext } from "../../../../src/application/battle/battleCommands";
import { handleBattleCommand } from "../../../../src/application/battle/battleCommands";
import type { BattleSessionEvent } from "../../../../src/application/battle/battleSession";
import { BattleSession } from "../../../../src/application/battle/battleSession";
import { deploymentSpot, formationSpot } from "../../../../src/application/battle/deployment";
import { FixedStep, STEP_SECONDS } from "../../../../src/application/battle/fixedStep";
import { PlayerController } from "../../../../src/application/battle/playerController";
import { skirmishSetupFrom } from "../../../../src/application/battle/skirmishSetup";
import type { BattleState, Order } from "../../../../src/domain/battle/battleState";
import { findBattleFighter } from "../../../../src/domain/battle/battleState";
import type { BattleFlow } from "../../../../src/domain/battle/ports/battleFlow";
import { contains } from "../../../../src/domain/battle/point";
import type { WarbandType } from "../../../../src/domain/model/warband";
import { SimpleEventBus } from "../../../../src/infrastructure/events/simpleEventBus";
import { SeededRandom } from "../../../../src/infrastructure/random/seededRandom";
import { seedFrom } from "../../../../src/infrastructure/random/urlSeed";
import { FreeSpace } from "../../../../src/rules/battle/freeSpace";
import { StandardBattleRules } from "../../../../src/rules/battle/standardBattleRules";
import { LOOTING_HELL } from "../../../../src/themes/lootingHell/lootingHellTheme";
import { AVERAGE, battleOf, boardOf, fighterOf } from "../../support/battleFixtures";

const [MOB, COMPANY] = LOOTING_HELL.warbandTypes as [WarbandType, WarbandType];
const WALLED = boardOf({ obstacles: [{ area: { x0: 0, z0: 9, x1: 20, z1: 11 }, height: 2, cover: "heavy", blocksMovement: true }] });

/** A flow that lets only the south act, and moves every fighter a metre east as time passes. */
const SOUTH_ONLY: BattleFlow = {
  sidesToAct: () => ["south"],
  advance: (state, seconds) => ({ state: { ...state, clock: state.clock + seconds, fighters: state.fighters.map((fighter) => ({ ...fighter, at: { ...fighter.at, x: fighter.at.x + 1 } })) }, events: [{ type: "battleWon", sideId: "south" }] }),
};

function contextFor(state: BattleState, flow: BattleFlow = SOUTH_ONLY): BattleContext {
  return { flow, rules: new StandardBattleRules(), space: new FreeSpace(state.board), random: new SeededRandom(1), warbandTypes: LOOTING_HELL.warbandTypes };
}

const sides = [
  { id: "south", name: MOB.name, warbandTypeId: MOB.id },
  { id: "north", name: COMPANY.name, warbandTypeId: COMPANY.id },
];

function run(state: BattleState, command: BattleCommand) {
  return handleBattleCommand(state, command, contextFor(state));
}

describe("battle commands", () => {
  const empty = battleOf([], { sides });

  it("set a fighter of the side's warband down, facing the board's middle, with its wounds", () => {
    const recruit = MOB.recruits[0]!;
    const outcome = run(empty, { type: "place", sideId: "south", recruitId: recruit.id, at: { x: 10, z: 2 } });
    if (!outcome.ok) throw new Error("refused");
    const [placed] = outcome.state.fighters;
    expect(placed).toMatchObject({ sideId: "south", recruitId: recruit.id, at: { x: 10, z: 2 }, activity: "idle" });
    expect(placed!.facing.z).toBeGreaterThan(0);
    expect(placed!.woundsLeft).toBe(placed!.wounds);
    expect(placed!.wounds).toBe(new StandardBattleRules().wounds(recruit.stats));
    expect(outcome.state.nextSerial).toBe(empty.nextSerial + 1);
    expect(outcome.events).toEqual([{ type: "fighterPlaced", fighterId: placed!.id }]);
  });

  it("move a fighter set down in a wall to the nearest open spot, and name fighters from the warband's names", () => {
    const state = { ...empty, board: WALLED };
    const first = handleBattleCommand(state, { type: "place", sideId: "north", recruitId: COMPANY.recruits[0]!.id, at: { x: 10, z: 10 } }, contextFor(state));
    if (!first.ok) throw new Error("refused");
    const placed = first.state.fighters[0]!;
    expect(new FreeSpace(WALLED).canStand(placed.at)).toBe(true);
    expect(COMPANY.namePool).toContain(placed.name);
  });

  it("refuse an unknown side or recruit, and a board with no room", () => {
    expect(run(empty, { type: "place", sideId: "west", recruitId: "x", at: { x: 1, z: 1 } })).toMatchObject({ ok: false, refusal: { code: "unknownSide" } });
    expect(run(empty, { type: "place", sideId: "south", recruitId: "captain", at: { x: 1, z: 1 } })).toMatchObject({ ok: false, refusal: { code: "unknownRecruit" } });
    const full = { ...empty, board: boardOf({ obstacles: [{ area: { x0: 0, z0: 0, x1: 20, z1: 20 }, height: 1, cover: "none", blocksMovement: true }] }) };
    expect(handleBattleCommand(full, { type: "place", sideId: "south", recruitId: MOB.recruits[0]!.id, at: { x: 1, z: 1 } }, contextFor(full))).toMatchObject({ ok: false, refusal: { code: "noRoom" } });
  });

  it("give a move order with its way, and an attack order on a standing enemy", () => {
    const state = battleOf([fighterOf("a", "south", { at: { x: 2, z: 2 } }), fighterOf("b", "north", { at: { x: 8, z: 18 } })], { sides });
    const moved = run(state, { type: "order", sideId: "south", fighterId: "a", order: { type: "moveTo", to: { x: 6, z: 2 } } });
    if (!moved.ok) throw new Error("refused");
    expect(findBattleFighter(moved.state, "a")).toMatchObject({ order: { type: "moveTo" }, route: [{ x: 6, z: 2 }] });
    expect(moved.events).toEqual([{ type: "orderGiven", fighterId: "a", order: { type: "moveTo", to: { x: 6, z: 2 } } }]);
    const attacking = run(state, { type: "order", sideId: "south", fighterId: "a", order: { type: "attack", targetId: "b" } });
    expect(attacking.ok && findBattleFighter(attacking.state, "a")?.order).toEqual({ type: "attack", targetId: "b" });
  });

  it("refuse orders for others' fighters, the fallen, friends and places no way leads to", () => {
    const state = battleOf([fighterOf("a", "south", { at: { x: 2, z: 2 } }), fighterOf("friend", "south"), fighterOf("b", "north"), fighterOf("fallen", "north", { activity: "down" })], { sides, board: WALLED });
    const order = (fighterId: string, given: Order, sideId = "south") => handleBattleCommand(state, { type: "order", sideId, fighterId, order: given }, contextFor(state));
    expect(order("ghost", { type: "hold" })).toMatchObject({ refusal: { code: "unknownFighter" } });
    expect(order("b", { type: "hold" })).toMatchObject({ refusal: { code: "notYourFighter" } });
    expect(order("fallen", { type: "hold" }, "north")).toMatchObject({ refusal: { code: "fighterDown" } });
    expect(order("a", { type: "attack", targetId: "ghost" })).toMatchObject({ refusal: { code: "unknownFighter" } });
    expect(order("a", { type: "attack", targetId: "friend" })).toMatchObject({ refusal: { code: "notAnEnemy" } });
    expect(order("a", { type: "attack", targetId: "fallen" })).toMatchObject({ refusal: { code: "fighterDown" } });
    expect(order("a", { type: "moveTo", to: { x: 2, z: 18 } })).toMatchObject({ refusal: { code: "unreachable" } });
  });

  it("clear a side's fighters and any winner, and refuse an unknown side", () => {
    const state = battleOf([fighterOf("a", "south"), fighterOf("b", "north")], { sides, winner: "north" });
    const cleared = run(state, { type: "clearSide", sideId: "south" });
    expect(cleared.ok && cleared.state.fighters.map((fighter) => fighter.id)).toEqual(["b"]);
    expect(cleared.ok && cleared.state.winner).toBeNull();
    expect(run(state, { type: "clearSide", sideId: "west" })).toMatchObject({ ok: false, refusal: { code: "unknownSide" } });
  });

  it("let a bomb fell the near, wound the tough, and pass over the far and the fallen", () => {
    const state = battleOf([
      fighterOf("near", "south", { at: { x: 10, z: 10 } }),
      fighterOf("tough", "north", { at: { x: 10.5, z: 10 }, wounds: 40, woundsLeft: 40 }),
      fighterOf("far", "north", { at: { x: 19, z: 19 } }),
      fighterOf("fallen", "south", { at: { x: 10, z: 10.5 }, woundsLeft: 0, activity: "down" }),
    ], { sides });
    const bombed = run(state, { type: "bomb", at: { x: 10, z: 10 } });
    if (!bombed.ok) throw new Error("refused");
    const after = (id: string) => findBattleFighter(bombed.state, id)!;
    expect(after("near")).toMatchObject({ activity: "down", woundsLeft: 0, route: [] });
    expect(after("tough").activity).not.toBe("down");
    expect(after("tough").woundsLeft).toBeLessThan(40);
    expect(after("far")).toBe(state.fighters[2]);
    expect(after("fallen")).toBe(state.fighters[3]);
    expect(bombed.events).toEqual([
      { type: "bombed", at: { x: 10, z: 10 }, hit: ["near", "tough"] },
      { type: "fighterDown", fighterId: "near" },
    ]);
  });

  it("refuse a bomb off the board", () => {
    const state = battleOf([fighterOf("a", "south")], { sides });
    expect(run(state, { type: "bomb", at: { x: -1, z: 5 } })).toMatchObject({ ok: false, refusal: { code: "offBoard" } });
    expect(run(state, { type: "bomb", at: { x: 5, z: 21 } })).toMatchObject({ ok: false, refusal: { code: "offBoard" } });
  });

  it("give a fighter other stats, its wounds following them but keeping those it has lost", () => {
    const rules = new StandardBattleRules();
    const tougher = { ...AVERAGE, fight: 5, wounds: 3 };
    const hurt = fighterOf("a", "south", { wounds: 2, woundsLeft: 1 });
    const outcome = run(battleOf([hurt], { sides }), { type: "setStats", sideId: "south", fighterId: "a", stats: tougher });
    if (!outcome.ok) throw new Error("refused");
    const changed = outcome.state.fighters[0]!;
    expect(changed.stats).toEqual(tougher);
    expect(changed.wounds).toBe(rules.wounds(tougher));
    expect(changed.wounds - changed.woundsLeft).toBe(hurt.wounds - hurt.woundsLeft);
    expect(outcome.events).toEqual([{ type: "statsChanged", fighterId: "a" }]);
  });

  it("never leave a standing fighter without wounds when its stats drop", () => {
    const hurt = fighterOf("a", "south", { wounds: 3, woundsLeft: 1 });
    const outcome = run(battleOf([hurt], { sides }), { type: "setStats", sideId: "south", fighterId: "a", stats: { ...AVERAGE, wounds: 1 } });
    expect(outcome.ok && outcome.state.fighters[0]!.woundsLeft).toBe(1);
  });

  it("refuse stats for an unknown fighter, another side's fighter and a fallen one", () => {
    const state = battleOf([fighterOf("a", "south"), fighterOf("fallen", "south", { woundsLeft: 0, activity: "down" })], { sides });
    const set = (sideId: string, fighterId: string) => run(state, { type: "setStats", sideId, fighterId, stats: AVERAGE });
    expect(set("south", "nobody")).toMatchObject({ ok: false, refusal: { code: "unknownFighter" } });
    expect(set("north", "a")).toMatchObject({ ok: false, refusal: { code: "notYourFighter" } });
    expect(set("south", "fallen")).toMatchObject({ ok: false, refusal: { code: "fighterDown" } });
  });
});

describe("the battle session", () => {
  function session(state: BattleState) {
    const bus = new SimpleEventBus<BattleSessionEvent>();
    const events: BattleSessionEvent[] = [];
    bus.subscribe((event) => events.push(event));
    return { session: new BattleSession(contextFor(state), bus, state), events };
  }

  it("keeps the state a command makes and announces its events, or announces the refusal", () => {
    const { session: battle, events } = session(battleOf([fighterOf("a", "south")], { sides }));
    battle.dispatch({ type: "clearSide", sideId: "south" });
    expect(battle.state.fighters).toEqual([]);
    battle.dispatch({ type: "clearSide", sideId: "west" });
    expect(events.map((event) => event.type)).toEqual(["sideCleared", "battleRefused"]);
  });

  it("asks only the sides the flow lets act for orders, and gives them", () => {
    const { session: battle } = session(battleOf([fighterOf("a", "south"), fighterOf("b", "north")], { sides }));
    const asked: string[] = [];
    battle.consult((sideId) => ({
      decide: () => {
        asked.push(sideId);
        return [{ fighterId: sideId === "south" ? "a" : "b", order: { type: "attack", targetId: sideId === "south" ? "b" : "a" } }];
      },
    }));
    expect(asked).toEqual(["south"]);
    expect(findBattleFighter(battle.state, "a")?.order.type).toBe("attack");
    expect(findBattleFighter(battle.state, "b")?.order.type).toBe("hold");
    battle.consult(() => undefined);
  });

  it("moves the battle on through its flow", () => {
    const { session: battle, events } = session(battleOf([fighterOf("a", "south", { at: { x: 2, z: 2 } })], { sides }));
    battle.advance(0.5);
    expect(battle.state.clock).toBe(0.5);
    expect(findBattleFighter(battle.state, "a")?.at.x).toBe(3);
    expect(events.map((event) => event.type)).toEqual(["battleWon"]);
  });
});

describe("the fixed step", () => {
  it("runs whole steps and carries the rest to the next frame", () => {
    const clock = new FixedStep();
    let steps = 0;
    expect(clock.run(STEP_SECONDS * 2.5, () => (steps += 1))).toBe(2);
    expect(clock.run(STEP_SECONDS * 0.6, () => (steps += 1))).toBe(1);
    expect(steps).toBe(3);
    expect(clock.run(-1, () => (steps += 1))).toBe(0);
  });

  it("drops the time of a very late frame rather than catching up on all of it", () => {
    expect(new FixedStep().run(60, () => undefined)).toBeLessThan(60 / STEP_SECONDS);
  });
});

describe("the player's controller", () => {
  it("hands over each fighter's latest order once", () => {
    const player = new PlayerController();
    player.give("a", { type: "hold" });
    player.give("b", { type: "hold" });
    player.give("a", { type: "attack", targetId: "x" });
    expect(player.decide()).toEqual([
      { fighterId: "b", order: { type: "hold" } },
      { fighterId: "a", order: { type: "attack", targetId: "x" } },
    ]);
    expect(player.decide()).toEqual([]);
  });
});

describe("deployment", () => {
  const strip = { x0: 5, z0: 0.5, x1: 15, z1: 4.5 };

  it("sets fighters up inside the strip, each on its own spot, the middle row first", () => {
    const spots = Array.from({ length: 20 }, (_, index) => deploymentSpot(strip, index));
    for (const spot of spots) expect(contains(strip, spot)).toBe(true);
    expect(new Set(spots.map((spot) => `${spot.x},${spot.z}`)).size).toBe(20);
    expect(spots[0]!.z).toBeCloseTo(2.5);
  });

  it("starts over once the strip is full", () => {
    expect(deploymentSpot(strip, 1000)).toEqual(deploymentSpot(strip, 1000 % 24));
  });

  it("sends several fighters to a square block round the spot", () => {
    const spots = Array.from({ length: 4 }, (_, index) => formationSpot({ x: 10, z: 10 }, index, 4));
    expect(spots.reduce((sum, spot) => sum + spot.x, 0) / 4).toBeCloseTo(10);
    expect(new Set(spots.map((spot) => `${spot.x},${spot.z}`)).size).toBe(4);
    expect(formationSpot({ x: 3, z: 4 }, 0, 1)).toEqual({ x: 3, z: 4 });
  });
});

describe("links", () => {
  it("fix the seed when they give a whole positive one", () => {
    expect(seedFrom("?seed=42", () => 7)).toBe(42);
    expect(seedFrom("?seed=-3", () => 7)).toBe(7);
    expect(seedFrom("", () => 7)).toBe(7);
  });

  it("set a skirmish up from its query, ignoring a count that isn't a whole positive number", () => {
    const setup = skirmishSetupFrom("?terrain=street&south=a&north=b&fighters=20");
    expect(setup.terrainId).toBe("street");
    expect([...setup.warbands]).toEqual([["south", "a"], ["north", "b"]]);
    expect(setup.fighters).toBe(20);
    expect(skirmishSetupFrom("?fighters=lots")).toEqual({ terrainId: null, warbands: new Map(), fighters: 0 });
  });
});
