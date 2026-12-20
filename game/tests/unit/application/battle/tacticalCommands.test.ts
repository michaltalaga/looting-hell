import { describe, expect, it } from "vitest";
import type { TacticalContext, TacticalOutcome } from "../../../../src/application/battle/tactics/tacticalCommands";
import { handleTacticalCommand } from "../../../../src/application/battle/tactics/tacticalCommands";
import type { BattleFighter } from "../../../../src/domain/battle/battleState";
import { findBattleFighter } from "../../../../src/domain/battle/battleState";
import type { Point } from "../../../../src/domain/battle/point";
import type { TacticalCommand } from "../../../../src/domain/battle/tacticalCommand";
import type { TacticalState } from "../../../../src/domain/battle/tacticalState";
import { battleOf, boardOf, fighterOf, tacticalContext, tacticalOf, weaponOf } from "../../support/battleFixtures";
import { ScriptedRandom } from "../../support/fixtures";

/** Dice that always roll lowest: every strike hits and wounds. */
const HITTING = () => new ScriptedRandom([0]);
/** Dice that always roll highest: every strike misses. */
const MISSING = () => new ScriptedRandom([0.99]);

const ctx = tacticalContext(HITTING());
/** Wounds that one strike with bare hands takes: a fighter with two of them stands one strike and falls to the next. */
const BLOW = ctx.tactics.strike(ctx.tactics.odds(ctx.tactics.unarmed, fighterOf("x", "north"), 0), HITTING()).wounds;
const cell = (x: number, z: number, context: TacticalContext = ctx) => context.space.cellAt({ x, z }) as Point;
const fighterAt = (id: string, sideId: string, x: number, z: number, more: Partial<BattleFighter> = {}) => fighterOf(id, sideId, { at: cell(x, z), ...more });

function run(state: TacticalState, command: TacticalCommand, context: TacticalContext = ctx): TacticalState {
  const outcome = handleTacticalCommand(state, command, context);
  if (!outcome.ok) throw new Error(`refused: ${outcome.refusal.code}`);
  return outcome.state;
}

function refusal(outcome: TacticalOutcome): string | null {
  return outcome.ok ? null : outcome.refusal.code;
}

const attempt = (state: TacticalState, command: TacticalCommand, context: TacticalContext = ctx) => handleTacticalCommand(state, command, context);
const fighter = (state: TacticalState, id: string) => findBattleFighter(state.battle, id) as BattleFighter;
const eventTypes = (outcome: TacticalOutcome) => (outcome.ok ? outcome.events.map((event) => event.type) : []);

describe("setting up a turn-based battle", () => {
  const zone = [cell(8, 2), cell(10, 2), cell(12, 2)];
  const waiting = fighterOf("a", "south", { at: zone[0] as Point });
  const setUp = () => tacticalOf([fighterAt("x", "north", 10, 17)], { phase: "deployment", round: 0, reserve: [waiting], zones: [{ sideId: "south", cells: zone }] });

  it("sets a fighter down from the reserve on a free hex of its side's zone, facing the middle of the board", () => {
    const outcome = attempt(setUp(), { type: "deploy", sideId: "south", fighterId: "a", at: { x: (zone[1] as Point).x + 0.2, z: (zone[1] as Point).z + 0.1 } });
    expect(eventTypes(outcome)).toEqual(["deployed"]);
    const state = (outcome as Extract<TacticalOutcome, { ok: true }>).state;
    expect(state.reserve).toHaveLength(0);
    expect(fighter(state, "a").at).toEqual(zone[1]);
    expect(fighter(state, "a").facing.z).toBeGreaterThan(0);
  });

  it("moves a fighter already set down to another hex of the zone", () => {
    const once = run(setUp(), { type: "deploy", sideId: "south", fighterId: "a", at: zone[1] as Point });
    const twice = run(once, { type: "deploy", sideId: "south", fighterId: "a", at: zone[2] as Point });
    expect(fighter(twice, "a").at).toEqual(zone[2]);
    expect(twice.battle.fighters.filter((one) => one.id === "a")).toHaveLength(1);
  });

  it("refuses a hex outside the zone, a hex taken, another side's fighter, a fighter nobody knows, and any time but setting up", () => {
    const state = setUp();
    expect(refusal(attempt(state, { type: "deploy", sideId: "south", fighterId: "a", at: cell(10, 10) }))).toBe("outOfZone");
    const crowded = { ...state, battle: { ...state.battle, fighters: [...state.battle.fighters, fighterOf("b", "south", { at: zone[1] as Point })] } };
    expect(refusal(attempt(crowded, { type: "deploy", sideId: "south", fighterId: "a", at: zone[1] as Point }))).toBe("noRoom");
    expect(refusal(attempt(state, { type: "deploy", sideId: "north", fighterId: "a", at: zone[1] as Point }))).toBe("notYourFighter");
    expect(refusal(attempt(state, { type: "deploy", sideId: "south", fighterId: "ghost", at: zone[1] as Point }))).toBe("unknownFighter");
    expect(refusal(attempt({ ...state, phase: "fighting" }, { type: "deploy", sideId: "south", fighterId: "a", at: zone[1] as Point }))).toBe("wrongPhase");
  });

  it("starts the first round, the first side to act, only once every fighter stands on the board", () => {
    expect(refusal(attempt(setUp(), { type: "startBattle" }))).toBe("reserveLeft");
    const placed = run(setUp(), { type: "deploy", sideId: "south", fighterId: "a", at: zone[0] as Point });
    const started = attempt(placed, { type: "startBattle" });
    expect(eventTypes(started)).toEqual(["battleStarted", "roundStarted"]);
    const state = (started as Extract<TacticalOutcome, { ok: true }>).state;
    expect(state.phase).toBe("fighting");
    expect(state.round).toBe(1);
    expect(state.sideToAct).toBe("south");
    expect(refusal(attempt(state, { type: "startBattle" }))).toBe("wrongPhase");
  });

  it("won't start a battle a side has no fighters in", () => {
    const lonely = tacticalOf([fighterAt("a", "south", 10, 2)], { phase: "deployment", round: 0 });
    expect(refusal(attempt(lonely, { type: "startBattle" }))).toBe("reserveLeft");
  });
});

describe("activating fighters in turn", () => {
  const twoAgainstOne = () => tacticalOf([fighterAt("a", "south", 6, 4), fighterAt("b", "south", 14, 4), fighterAt("x", "north", 10, 16)]);

  it("makes one of the side's fighters the one acting", () => {
    const outcome = attempt(twoAgainstOne(), { type: "activate", sideId: "south", fighterId: "a" });
    expect(eventTypes(outcome)).toEqual(["activated"]);
    expect((outcome as Extract<TacticalOutcome, { ok: true }>).state.activation).toEqual({ fighterId: "a", walked: 0, struck: false });
  });

  it("refuses the other side's turn, an enemy, a fighter down, one that has acted, and one nobody knows", () => {
    const state = twoAgainstOne();
    expect(refusal(attempt(state, { type: "activate", sideId: "north", fighterId: "x" }))).toBe("notYourTurn");
    expect(refusal(attempt(state, { type: "activate", sideId: "south", fighterId: "x" }))).toBe("notYourFighter");
    expect(refusal(attempt(state, { type: "activate", sideId: "south", fighterId: "ghost" }))).toBe("unknownFighter");
    const fallen = { ...state, battle: battleOf(state.battle.fighters.map((one) => (one.id === "a" ? { ...one, activity: "down" as const, woundsLeft: 0 } : one))) };
    expect(refusal(attempt(fallen, { type: "activate", sideId: "south", fighterId: "a" }))).toBe("fighterDown");
    expect(refusal(attempt({ ...state, spent: ["a"] }, { type: "activate", sideId: "south", fighterId: "a" }))).toBe("alreadyActed");
    expect(refusal(attempt({ ...state, phase: "deployment" }, { type: "activate", sideId: "south", fighterId: "a" }))).toBe("wrongPhase");
  });

  it("switches to another fighter while the first has done nothing, but not once it has walked", () => {
    const chosen = run(twoAgainstOne(), { type: "activate", sideId: "south", fighterId: "a" });
    expect(run(chosen, { type: "activate", sideId: "south", fighterId: "b" }).activation?.fighterId).toBe("b");
    const walked = { ...chosen, activation: { fighterId: "a", walked: 1, struck: false } };
    expect(refusal(attempt(walked, { type: "activate", sideId: "south", fighterId: "b" }))).toBe("anotherActing");
    expect(run(walked, { type: "activate", sideId: "south", fighterId: "a" }).activation).toEqual(walked.activation);
  });

  it("hands the turn to the other side, back again when it has nobody left to act, and starts a new round once all have acted", () => {
    let state = run(twoAgainstOne(), { type: "activate", sideId: "south", fighterId: "a" });
    state = run(state, { type: "endActivation", sideId: "south" });
    expect(state.sideToAct).toBe("north");
    expect(state.spent).toEqual(["a"]);
    state = run(run(state, { type: "activate", sideId: "north", fighterId: "x" }), { type: "endActivation", sideId: "north" });
    expect(state.sideToAct).toBe("south");
    state = run(state, { type: "activate", sideId: "south", fighterId: "b" });
    const outcome = attempt(state, { type: "endActivation", sideId: "south" });
    expect(eventTypes(outcome)).toEqual(["activationEnded", "roundStarted"]);
    const next = (outcome as Extract<TacticalOutcome, { ok: true }>).state;
    expect(next.round).toBe(2);
    expect(next.spent).toEqual([]);
    // The sides take turns to open a round.
    expect(next.sideToAct).toBe("north");
  });

  it("refuses to end an activation nobody started, or while fighters still move", () => {
    expect(refusal(attempt(twoAgainstOne(), { type: "endActivation", sideId: "south" }))).toBe("notActing");
    const state = run(twoAgainstOne(), { type: "activate", sideId: "south", fighterId: "a" });
    const moving = { ...state, battle: battleOf(state.battle.fighters.map((one) => (one.id === "a" ? { ...one, route: [cell(6, 6)] } : one))) };
    expect(refusal(attempt(moving, { type: "endActivation", sideId: "south" }))).toBe("stillMoving");
  });
});

describe("walking", () => {
  const acting = (fighters: BattleFighter[]) => run(tacticalOf(fighters), { type: "activate", sideId: "south", fighterId: "a" });

  it("walks the fighter acting to a hex within its Move, hex by hex, counting its steps", () => {
    const state = acting([fighterAt("a", "south", 10, 4), fighterAt("x", "north", 10, 18)]);
    const to = cell(10, 7);
    const outcome = attempt(state, { type: "walk", sideId: "south", fighterId: "a", to });
    expect(eventTypes(outcome)).toEqual(["walked"]);
    const walked = (outcome as Extract<TacticalOutcome, { ok: true }>).state;
    const a = fighter(walked, "a");
    expect(a.route.at(-1)).toEqual(to);
    expect(a.activity).toBe("moving");
    expect(walked.activation?.walked).toBe(ctx.space.distance(cell(10, 4), to));
  });

  it("refuses a hex beyond its Move, a fighter not acting, and walking after striking", () => {
    const state = acting([fighterAt("a", "south", 10, 2), fighterAt("b", "south", 4, 2), fighterAt("x", "north", 10, 18)]);
    expect(refusal(attempt(state, { type: "walk", sideId: "south", fighterId: "a", to: cell(10, 15) }))).toBe("tooFar");
    expect(refusal(attempt(state, { type: "walk", sideId: "south", fighterId: "b", to: cell(4, 4) }))).toBe("notActing");
    const struck = { ...state, activation: { fighterId: "a", walked: 0, struck: true } };
    expect(refusal(attempt(struck, { type: "walk", sideId: "south", fighterId: "a", to: cell(10, 4) }))).toBe("alreadyStruck");
  });

  it("stops on coming next to an enemy: no hex past one is in reach", () => {
    const state = acting([fighterAt("a", "south", 10, 4), fighterAt("x", "north", 10, 8)]);
    const beside = ctx.space.neighbours(cell(10, 8)).find((spot) => spot.z < 8) as Point;
    expect(attempt(state, { type: "walk", sideId: "south", fighterId: "a", to: beside }).ok).toBe(true);
    const behind = cell(10, 10.5);
    expect(ctx.space.distance(cell(10, 4), behind)).toBeLessThanOrEqual(4);
    expect(refusal(attempt(state, { type: "walk", sideId: "south", fighterId: "a", to: behind }))).toBe("tooFar");
  });

  it("ends the activation by itself once the fighter has walked all its Move with no enemy to strike", () => {
    const state = acting([fighterAt("a", "south", 10, 2), fighterAt("x", "north", 10, 18)]);
    const far = ctx.space.reachable(cell(10, 2), 4, { occupied: () => false, stopsAt: () => false }).find((walk) => walk.steps === 4) as { to: Point };
    const outcome = attempt(state, { type: "walk", sideId: "south", fighterId: "a", to: far.to });
    expect(eventTypes(outcome)).toEqual(["walked", "activationEnded"]);
    expect((outcome as Extract<TacticalOutcome, { ok: true }>).state.sideToAct).toBe("north");
  });
});

describe("striking", () => {
  const facingOff = (more: BattleFighter[] = []) => {
    const a = fighterAt("a", "south", 10, 8, { wounds: 2 * BLOW, woundsLeft: 2 * BLOW });
    const x = fighterOf("x", "north", { at: ctx.space.neighbours(a.at).find((spot) => spot.z > a.at.z) as Point, wounds: 2 * BLOW, woundsLeft: 2 * BLOW });
    return run(tacticalOf([a, x, ...more]), { type: "activate", sideId: "south", fighterId: "a" });
  };

  it("wounds the enemy next to it, swings for a moment, and ends its activation", () => {
    const outcome = attempt(facingOff([fighterAt("y", "north", 2, 18)]), { type: "strike", sideId: "south", fighterId: "a", targetId: "x" });
    expect(eventTypes(outcome)).toEqual(["struck", "strikeRolled", "activationEnded"]);
    const state = (outcome as Extract<TacticalOutcome, { ok: true }>).state;
    expect(fighter(state, "x").woundsLeft).toBe(BLOW);
    expect(fighter(state, "a").activity).toBe("striking");
    expect(fighter(state, "a").recovery).toBe(ctx.playback.strikeSeconds);
    expect(state.activation).toBeNull();
    expect(state.sideToAct).toBe("north");
  });

  it("leaves the enemy unhurt when the strike misses", () => {
    const missing = tacticalContext(MISSING());
    const state = run(facingOff(), { type: "strike", sideId: "south", fighterId: "a", targetId: "x" }, missing);
    expect(fighter(state, "x").woundsLeft).toBe(2 * BLOW);
  });

  it("fells an enemy left with no wounds, counting it to the striker, and the last side standing wins", () => {
    const state = facingOff();
    const weak = { ...state, battle: battleOf(state.battle.fighters.map((one) => (one.id === "x" ? { ...one, woundsLeft: 1 } : one))) };
    const outcome = attempt(weak, { type: "strike", sideId: "south", fighterId: "a", targetId: "x" });
    expect(eventTypes(outcome)).toEqual(["struck", "strikeRolled", "fighterDown", "battleWon"]);
    const won = (outcome as Extract<TacticalOutcome, { ok: true }>).state;
    expect(fighter(won, "x").activity).toBe("down");
    expect(won.takedowns).toEqual({ a: 1 });
    expect(won.phase).toBe("over");
    expect(won.battle.winner).toBe("south");
  });

  it("strikes with the weapon that takes the most wounds on average, and says which and what its dice did", () => {
    const facing = facingOff([fighterAt("y", "north", 2, 18)]);
    const tough = battleOf(facing.battle.fighters.map((one) => (one.id === "x" ? { ...one, wounds: 20, woundsLeft: 20 } : one)));
    const state = { ...facing, battle: tough, arms: { a: [weaponOf("Ladle", 1, 2, 3, 1, 4), weaponOf("Cleaver", 1, 3, 4, 2, 4)] } };
    const outcome = attempt(state, { type: "strike", sideId: "south", fighterId: "a", targetId: "x" });
    const rolled = outcome.ok ? outcome.events.find((event) => event.type === "strikeRolled") : undefined;
    expect(rolled).toMatchObject({ attackerId: "a", defenderId: "x", weaponName: "Cleaver", attacks: 3, hits: 3, criticals: 3, wounds: 12 });
    expect(fighter((outcome as Extract<TacticalOutcome, { ok: true }>).state, "x").woundsLeft).toBe(20 - 12);
  });

  it("shoots an enemy in sight as far off as the weapon's Range, but not one beyond it or out of sight", () => {
    const shooter = fighterAt("a", "south", 10, 4, { wounds: 20, woundsLeft: 20 });
    const near = fighterAt("x", "north", 10, 9, { wounds: 20, woundsLeft: 20 });
    const far = fighterAt("y", "north", 10, 18, { wounds: 20, woundsLeft: 20 });
    const armed = { ...run(tacticalOf([shooter, near, far]), { type: "activate", sideId: "south", fighterId: "a" }), arms: { a: [weaponOf("Arquebus", 8, 1, 4, 4, 8)] } };
    expect(attempt(armed, { type: "strike", sideId: "south", fighterId: "a", targetId: "x" }).ok).toBe(true);
    expect(refusal(attempt(armed, { type: "strike", sideId: "south", fighterId: "a", targetId: "y" }))).toBe("tooFar");
    const walled = tacticalContext(HITTING(), boardOf({ obstacles: [{ area: { x0: 2, z0: 6, x1: 18, z1: 7 }, height: 3, cover: "heavy", blocksMovement: true }] }));
    expect(refusal(attempt(armed, { type: "strike", sideId: "south", fighterId: "a", targetId: "x" }, walled))).toBe("tooFar");
  });

  it("refuses an enemy out of reach, a friend, a fighter down or unknown, and a second strike", () => {
    const state = facingOff([fighterAt("b", "south", 4, 8), fighterAt("y", "north", 2, 18)]);
    expect(refusal(attempt(state, { type: "strike", sideId: "south", fighterId: "a", targetId: "y" }))).toBe("tooFar");
    expect(refusal(attempt(state, { type: "strike", sideId: "south", fighterId: "a", targetId: "b" }))).toBe("notAnEnemy");
    expect(refusal(attempt(state, { type: "strike", sideId: "south", fighterId: "a", targetId: "ghost" }))).toBe("unknownFighter");
    const fallen = { ...state, battle: battleOf(state.battle.fighters.map((one) => (one.id === "x" ? { ...one, activity: "down" as const } : one))) };
    expect(refusal(attempt(fallen, { type: "strike", sideId: "south", fighterId: "a", targetId: "x" }))).toBe("fighterDown");
    const struck = { ...state, activation: { fighterId: "a", walked: 0, struck: true } };
    expect(refusal(attempt(struck, { type: "strike", sideId: "south", fighterId: "a", targetId: "x" }))).toBe("alreadyStruck");
    expect(refusal(attempt(state, { type: "strike", sideId: "south", fighterId: "b", targetId: "x" }))).toBe("notActing");
  });
});

describe("retreating", () => {
  it("ends the battle with the other side holding the field", () => {
    const outcome = attempt(tacticalOf([fighterAt("a", "south", 10, 4), fighterAt("x", "north", 10, 16)]), { type: "retreat", sideId: "south" });
    expect(eventTypes(outcome)).toEqual(["retreated", "battleWon"]);
    const state = (outcome as Extract<TacticalOutcome, { ok: true }>).state;
    expect(state.phase).toBe("over");
    expect(state.retreated).toBe("south");
    expect(state.battle.winner).toBe("north");
    expect(refusal(attempt(state, { type: "retreat", sideId: "north" }))).toBe("wrongPhase");
  });

  it("refuses a side nobody knows", () => {
    expect(refusal(attempt(tacticalOf([]), { type: "retreat", sideId: "east" }))).toBe("unknownSide");
  });
});
