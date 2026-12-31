import { describe, expect, it } from "vitest";
import type { TacticalOutcome } from "../../../../src/application/battle/tactics/commandOutcome";
import type { TacticalContext } from "../../../../src/application/battle/tactics/tacticalCommands";
import { handleTacticalCommand } from "../../../../src/application/battle/tactics/tacticalCommands";
import { landBlow } from "../../../../src/application/battle/tactics/landBlow";
import { walkedOut } from "../../../../src/application/battle/tactics/onTheWay";
import type { TacticalStep } from "../../../../src/application/battle/tactics/turns";
import type { BattleFighter } from "../../../../src/domain/battle/battleState";
import { findBattleFighter, replaceBattleFighter } from "../../../../src/domain/battle/battleState";
import type { Point } from "../../../../src/domain/battle/point";
import type { TacticalCommand } from "../../../../src/domain/battle/tacticalCommand";
import type { TacticalState } from "../../../../src/domain/battle/tacticalState";
import { AVERAGE, USUAL_STRIKE, battleOf, boardOf, fighterOf, obstacleOn, tacticalContext, tacticalOf, weaponOf, struckFor, walkedBy } from "../../support/battleFixtures";
import { ScriptedRandom } from "../../support/fixtures";

/** Dice that always roll lowest: every strike hits, for the least its weapon does. */
const HITTING = () => new ScriptedRandom([0]);
/** Dice that always roll highest: every strike misses. */
const MISSING = () => new ScriptedRandom([0.99]);

const ctx = tacticalContext(HITTING());
/** Wounds that one strike with bare hands takes: a fighter with two of them stands one strike and falls to the next. */
const BLOW = ctx.tactics.strike(ctx.tactics.odds(ctx.tactics.unarmed, fighterOf("a", "south"), fighterOf("x", "north"), 0), HITTING()) ?? 0;
/** Whose action points are good for one blow with bare hands, and no more. */
const ONE_BLOW = { ...AVERAGE, points: ctx.tactics.cost(ctx.tactics.unarmed) };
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
/** What this many seconds bring, as the battle's session lets them pass. */
const after = (seconds: number, state: TacticalState, context: TacticalContext = ctx): TacticalStep => landBlow({ ...state, battle: context.playback.advance(state.battle, seconds) }, context);
/** Strikes, and waits for the blow to land. */
const struck = (state: TacticalState, targetId = "x", context: TacticalContext = ctx) => after(USUAL_STRIKE.landsAfter, run(state, { type: "strike", sideId: "south", fighterId: "a", targetId }, context), context);
const typesOf = ({ events }: TacticalStep) => events.map((event) => event.type);

describe("activating fighters in turn", () => {
  const twoAgainstOne = () => tacticalOf([fighterAt("a", "south", 6, 4), fighterAt("b", "south", 14, 4), fighterAt("x", "north", 10, 16)]);

  it("makes one of the side's fighters the one acting", () => {
    const outcome = attempt(twoAgainstOne(), { type: "activate", sideId: "south", fighterId: "a" });
    expect(eventTypes(outcome)).toEqual(["activated"]);
    expect((outcome as Extract<TacticalOutcome, { ok: true }>).state.activation).toEqual({ fighterId: "a", did: [] });
  });

  it("refuses the other side's turn, an enemy, a fighter down, one that has acted, and one nobody knows", () => {
    const state = twoAgainstOne();
    expect(refusal(attempt(state, { type: "activate", sideId: "north", fighterId: "x" }))).toBe("notYourTurn");
    expect(refusal(attempt(state, { type: "activate", sideId: "south", fighterId: "x" }))).toBe("notYourFighter");
    expect(refusal(attempt(state, { type: "activate", sideId: "south", fighterId: "ghost" }))).toBe("unknownFighter");
    const fallen = { ...state, battle: battleOf(state.battle.fighters.map((one) => (one.id === "a" ? { ...one, activity: "down" as const, woundsLeft: 0 } : one))) };
    expect(refusal(attempt(fallen, { type: "activate", sideId: "south", fighterId: "a" }))).toBe("fighterDown");
    expect(refusal(attempt({ ...state, unaware: ["a"] }, { type: "activate", sideId: "south", fighterId: "a" }))).toBe("notInFight");
    expect(refusal(attempt({ ...state, spent: ["a"] }, { type: "activate", sideId: "south", fighterId: "a" }))).toBe("alreadyActed");
    expect(refusal(attempt({ ...state, phase: "walking" }, { type: "activate", sideId: "south", fighterId: "a" }))).toBe("wrongPhase");
  });

  it("switches to another fighter while the first has done nothing, but not once it has walked", () => {
    const chosen = run(twoAgainstOne(), { type: "activate", sideId: "south", fighterId: "a" });
    expect(run(chosen, { type: "activate", sideId: "south", fighterId: "b" }).activation?.fighterId).toBe("b");
    const walked = { ...chosen, activation: { fighterId: "a", did: [walkedBy(1)] } };
    expect(refusal(attempt(walked, { type: "activate", sideId: "south", fighterId: "b" }))).toBe("anotherActing");
    expect(run(walked, { type: "activate", sideId: "south", fighterId: "a" }).activation).toEqual(walked.activation);
  });

  it("lets go of whoever is acting while they have done nothing, the turn still their side's, but not once they have walked", () => {
    const letGo = { type: "deactivate", sideId: "south" } as const;
    const state = twoAgainstOne();
    expect(refusal(attempt(state, letGo))).toBe("notActing");
    const chosen = run(state, { type: "activate", sideId: "south", fighterId: "a" });
    expect(refusal(attempt(chosen, { ...letGo, sideId: "north" }))).toBe("notYourTurn");
    expect(refusal(attempt({ ...chosen, activation: { fighterId: "a", did: [walkedBy(1)] } }, letGo))).toBe("alreadyBegun");
    expect(eventTypes(attempt(chosen, letGo))).toEqual(["deactivated"]);
    expect(run(chosen, letGo)).toEqual(state);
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

  it("leaves those who know nothing of the fight out of the turns, and ends it once nobody else is left on their side", () => {
    const state = tacticalOf([fighterAt("a", "south", 6, 4), fighterAt("x", "north", 10, 16), fighterAt("y", "north", 14, 16)], { unaware: ["y"], spent: ["x"], activation: { fighterId: "a", did: [] } });
    const round = attempt(state, { type: "endActivation", sideId: "south" });
    expect(round).toMatchObject({ ok: true, events: [{ type: "activationEnded", next: null }, { type: "roundStarted", sideId: "north" }] });
    const felled = { ...state, battle: battleOf(state.battle.fighters.map((one) => (one.id === "x" ? { ...one, activity: "down" as const, woundsLeft: 0 } : one))) };
    const ended = attempt(felled, { type: "endActivation", sideId: "south" });
    expect(eventTypes(ended)).toEqual(["activationEnded", "fightEnded"]);
    expect((ended as Extract<TacticalOutcome, { ok: true }>).state).toMatchObject({ phase: "walking", activation: null, unaware: ["y"] });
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
    expect(a.activity).toBe("walking");
    expect(walked.activation?.did).toEqual([walkedBy(ctx.space.distance(cell(10, 4), to))]);
  });

  it("refuses a hex beyond what a whole turn takes them, a fighter not acting, and walking with no action points left", () => {
    const state = acting([fighterAt("a", "south", 10, 2), fighterAt("b", "south", 4, 2), fighterAt("x", "north", 10, 18)]);
    expect(refusal(attempt(state, { type: "walk", sideId: "south", fighterId: "a", to: cell(10, 15) }))).toBe("tooFar");
    expect(refusal(attempt(state, { type: "walk", sideId: "south", fighterId: "b", to: cell(4, 4) }))).toBe("notActing");
    const struck = { ...state, activation: { fighterId: "a", did: [struckFor(4)] } };
    expect(refusal(attempt(struck, { type: "walk", sideId: "south", fighterId: "a", to: cell(10, 4) }))).toBe("nothingLeft");
  });

  it("stops on coming next to an enemy: no hex past one is in reach", () => {
    const state = acting([fighterAt("a", "south", 10, 4), fighterAt("x", "north", 10, 6.4)]);
    const beside = ctx.space.neighbours(cell(10, 6.4)).find((spot) => spot.z < 6.4) as Point;
    expect(attempt(state, { type: "walk", sideId: "south", fighterId: "a", to: beside }).ok).toBe(true);
    const behind = cell(10, 8);
    expect(ctx.space.distance(cell(10, 4), behind)).toBeLessThanOrEqual(AVERAGE["points"]!);
    expect(refusal(attempt(state, { type: "walk", sideId: "south", fighterId: "a", to: behind }))).toBe("tooFar");
  });

  it("ends the activation by itself once the fighter has walked away all its points and got there, whoever stands beside them", () => {
    const state = acting([fighterAt("a", "south", 10, 2), fighterAt("x", "north", 10, 18)]);
    const far = ctx.space.reachable(cell(10, 2), 4, { occupied: () => false, stopsAt: () => false }).find((walk) => walk.steps === 4) as { to: Point };
    const outcome = attempt(state, { type: "walk", sideId: "south", fighterId: "a", to: far.to });
    expect(eventTypes(outcome)).toEqual(["walked"]);
    const walking = (outcome as Extract<TacticalOutcome, { ok: true }>).state;
    // Only there does the fighter see whom they could strike, so until then it isn't said that they have acted.
    expect(walkedOut(walking, ctx)).toBeNull();
    const there = { ...walking, battle: ctx.playback.advance(walking.battle, 60) };
    expect(walkedOut(there, ctx)).toMatchObject({ events: [{ type: "activationEnded", fighterId: "a", next: "north" }], state: { sideToAct: "north" } });
    const beside = ctx.space.neighbours(far.to)[0] as Point;
    const met = { ...there, battle: replaceBattleFighter(there.battle, { ...fighter(there, "x"), at: beside }) };
    expect(walkedOut(met, ctx)?.events).toMatchObject([{ type: "activationEnded" }]);
    // With enough left for a blow, or for another step, the turn goes on.
    for (const steps of [2, 3]) expect(walkedOut({ ...met, activation: { fighterId: "a", did: [walkedBy(steps)] } }, ctx)).toBeNull();
  });
});

describe("striking", () => {
  const facingOff = (more: BattleFighter[] = []) => {
    const a = fighterAt("a", "south", 10, 8, { stats: ONE_BLOW, wounds: 2 * BLOW, woundsLeft: 2 * BLOW });
    const x = fighterOf("x", "north", { at: ctx.space.neighbours(a.at).find((spot) => spot.z > a.at.z) as Point, wounds: 2 * BLOW, woundsLeft: 2 * BLOW });
    return run(tacticalOf([a, x, ...more]), { type: "activate", sideId: "south", fighterId: "a" });
  };

  it("only swings at first: the enemy is hurt, and the activation over, once the blow lands", () => {
    const outcome = attempt(facingOff([fighterAt("y", "north", 2, 18)]), { type: "strike", sideId: "south", fighterId: "a", targetId: "x" });
    expect(eventTypes(outcome)).toEqual(["swung"]);
    const swung = (outcome as Extract<TacticalOutcome, { ok: true }>).state;
    expect(fighter(swung, "a").activity).toBe("striking");
    expect(fighter(swung, "x").woundsLeft).toBe(2 * BLOW);
    expect(swung.sideToAct).toBe("south");
    const { landsAfter, endsAfter } = USUAL_STRIKE;
    const early = after(landsAfter / 2, swung);
    expect(early.events).toEqual([]);
    expect(fighter(early.state, "x").woundsLeft).toBe(2 * BLOW);
    const landed = after(landsAfter / 2, early.state);
    expect(typesOf(landed)).toEqual(["struck", "strikeRolled", "activationEnded"]);
    expect(landed.events[0]).toMatchObject({ attackerId: "a", defenderId: "x", result: "wounded", wounds: BLOW });
    expect(fighter(landed.state, "x").woundsLeft).toBe(BLOW);
    expect(landed.state.activation).toBeNull();
    expect(landed.state.sideToAct).toBe("north");
    // It follows through, and nobody acts until it has; its blow lands only once.
    expect(ctx.playback.busy(landed.state.battle)).toBe(true);
    const over = after(endsAfter - landsAfter, landed.state);
    expect(over.events).toEqual([]);
    expect(fighter(over.state, "a")).toMatchObject({ activity: "idle", blow: null });
    expect(ctx.playback.busy(over.state.battle)).toBe(false);
  });

  it("goes on striking, or walks away, for as long as there are points left for it", () => {
    const facing = facingOff();
    const able = { ...facing, battle: replaceBattleFighter(facing.battle, { ...fighter(facing, "a"), stats: { ...AVERAGE, points: 5 } }) };
    const once = struck({ ...able, battle: replaceBattleFighter(able.battle, { ...fighter(able, "x"), wounds: 100, woundsLeft: 100 }) });
    expect(typesOf(once)).toEqual(["struck", "strikeRolled"]);
    const still = after(60, once.state).state;
    const away = ctx.space.neighbours(fighter(still, "a").at).find((spot) => ctx.space.distance(spot, fighter(still, "x").at) > 1) as Point;
    expect(attempt(still, { type: "walk", sideId: "south", fighterId: "a", to: away }).ok).toBe(true);
    const twice = after(60, struck(still).state).state;
    // The point left is too little for a third blow, though good for a step.
    expect(refusal(attempt(twice, { type: "strike", sideId: "south", fighterId: "a", targetId: "x" }))).toBe("tooFewPoints");
    expect(attempt(twice, { type: "walk", sideId: "south", fighterId: "a", to: away }).ok).toBe(true);
  });

  it("lessens each blow by the armour of whoever is struck", () => {
    const facing = facingOff();
    const armoured = { ...facing, battle: replaceBattleFighter(facing.battle, { ...fighter(facing, "x"), armour: { armour: 1, burden: 0 } }) };
    expect(struck(armoured).events[0]).toMatchObject({ result: "wounded", wounds: BLOW - 1 });
  });

  it("turns the enemy to face whoever strikes at it", () => {
    const away = facingOff();
    const behind = { ...away, battle: replaceBattleFighter(away.battle, { ...fighter(away, "x"), facing: { x: 1, z: 0 } }) };
    const swung = run(behind, { type: "strike", sideId: "south", fighterId: "a", targetId: "x" });
    const [a, x] = [fighter(swung, "a"), fighter(swung, "x")];
    expect(x.facing).toEqual({ x: a.at.x - x.at.x, z: a.at.z - x.at.z });
    expect(a.facing).toEqual({ x: x.at.x - a.at.x, z: x.at.z - a.at.z });
  });

  it("lands the blow and is done with it all the same when a slow frame skips past both", () => {
    const swung = run(facingOff(), { type: "strike", sideId: "south", fighterId: "a", targetId: "x" });
    const { state } = after(60, swung);
    expect(fighter(state, "x").woundsLeft).toBe(BLOW);
    expect(fighter(state, "a").activity).toBe("idle");
    expect(ctx.playback.busy(state.battle)).toBe(false);
  });

  it("leaves the enemy unhurt when the strike misses", () => {
    const missed = struck(facingOff(), "x", tacticalContext(MISSING()));
    expect(missed.events[0]).toMatchObject({ type: "struck", result: "missed", wounds: 0 });
    expect(fighter(missed.state, "x").woundsLeft).toBe(2 * BLOW);
  });

  it("fells an enemy left with no wounds, counting it to the striker; nobody of them left, the fight ends, but not the battle", () => {
    const state = facingOff();
    const weak = { ...state, battle: battleOf(state.battle.fighters.map((one) => (one.id === "x" ? { ...one, woundsLeft: 1 } : one))) };
    const felled = struck(weak);
    expect(typesOf(felled)).toEqual(["struck", "strikeRolled", "fighterDown", "activationEnded", "fightEnded"]);
    const taken = felled.state;
    expect(fighter(taken, "x").activity).toBe("down");
    expect(taken.battle.fallen).toEqual(["x"]);
    expect(taken.takedowns).toEqual({ a: 1 });
    expect(taken.phase).toBe("walking");
    expect(taken.battle.winner).toBeNull();
  });

  it("strikes with the weapon that takes the most wounds on average, and says which and what its dice did", () => {
    const facing = facingOff([fighterAt("y", "north", 2, 18)]);
    const tough = battleOf(facing.battle.fighters.map((one) => (one.id === "x" ? { ...one, wounds: 20, woundsLeft: 20 } : one)));
    const landed = struck({ ...facing, battle: tough, arms: { a: [weaponOf("Ladle", { damage: [1, 4] }), weaponOf("Cleaver")] } });
    expect(landed.events.find((event) => event.type === "strikeRolled")).toMatchObject({ attackerId: "a", defenderId: "x", weaponName: "Cleaver", attacks: 1, hits: 1, criticals: 0, wounds: 2 });
    expect(fighter(landed.state, "x").woundsLeft).toBe(20 - 2);
  });

  it("shoots an enemy in sight as far off as the weapon's Range, but not one beyond it or out of sight", () => {
    const shooter = fighterAt("a", "south", 10, 4, { wounds: 20, woundsLeft: 20 });
    const near = fighterAt("x", "north", 10, 9, { wounds: 20, woundsLeft: 20 });
    const far = fighterAt("y", "north", 10, 18, { wounds: 20, woundsLeft: 20 });
    const armed = { ...run(tacticalOf([shooter, near, far]), { type: "activate", sideId: "south", fighterId: "a" }), arms: { a: [weaponOf("Arquebus", { reach: 8, damage: [4, 8] })] } };
    expect(attempt(armed, { type: "strike", sideId: "south", fighterId: "a", targetId: "x" }).ok).toBe(true);
    expect(refusal(attempt(armed, { type: "strike", sideId: "south", fighterId: "a", targetId: "y" }))).toBe("tooFar");
    const walled = tacticalContext(HITTING(), boardOf({ obstacles: [obstacleOn({ x0: 2, z0: 6, x1: 18, z1: 7 })] }));
    expect(refusal(attempt(armed, { type: "strike", sideId: "south", fighterId: "a", targetId: "x" }, walled))).toBe("tooFar");
  });

  it("refuses an enemy out of reach, a friend, a fighter down or unknown, and a second strike", () => {
    const state = facingOff([fighterAt("b", "south", 4, 8), fighterAt("y", "north", 2, 18)]);
    expect(refusal(attempt(state, { type: "strike", sideId: "south", fighterId: "a", targetId: "y" }))).toBe("tooFar");
    expect(refusal(attempt(state, { type: "strike", sideId: "south", fighterId: "a", targetId: "b" }))).toBe("notAnEnemy");
    expect(refusal(attempt(state, { type: "strike", sideId: "south", fighterId: "a", targetId: "ghost" }))).toBe("unknownFighter");
    const fallen = { ...state, battle: battleOf(state.battle.fighters.map((one) => (one.id === "x" ? { ...one, activity: "down" as const } : one))) };
    expect(refusal(attempt(fallen, { type: "strike", sideId: "south", fighterId: "a", targetId: "x" }))).toBe("fighterDown");
    const struck = { ...state, activation: { fighterId: "a", did: [struckFor(4)] } };
    expect(refusal(attempt(struck, { type: "strike", sideId: "south", fighterId: "a", targetId: "x" }))).toBe("nothingLeft");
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

  it("doesn't escape a blow already swung: it lands first, and may end the battle by itself", () => {
    const x = fighterAt("x", "north", 10, 8, { wounds: 2 * BLOW, woundsLeft: 2 * BLOW });
    const a = fighterOf("a", "south", { at: ctx.space.neighbours(x.at)[0] as Point, stats: ONE_BLOW });
    const swung = (more: Partial<BattleFighter>) => run(run(tacticalOf([a, { ...x, ...more }]), { type: "activate", sideId: "south", fighterId: "a" }), { type: "strike", sideId: "south", fighterId: "a", targetId: "x" });
    const hurt = attempt(swung({}), { type: "retreat", sideId: "north" });
    expect(eventTypes(hurt)).toEqual(["struck", "strikeRolled", "activationEnded", "retreated", "battleWon"]);
    expect(fighter((hurt as Extract<TacticalOutcome, { ok: true }>).state, "x").woundsLeft).toBe(BLOW);
    // With nobody left there is nobody to flee, nor to flee from.
    for (const sideId of ["north", "south"]) {
      const felled = attempt(swung({ woundsLeft: 1 }), { type: "retreat", sideId });
      expect(eventTypes(felled)).toEqual(["struck", "strikeRolled", "fighterDown", "activationEnded", "fightEnded"]);
      const { state } = felled as Extract<TacticalOutcome, { ok: true }>;
      expect(state.retreated).toBeNull();
      expect(refusal(attempt(state, { type: "retreat", sideId }))).toBe("wrongPhase");
    }
  });

  it("refuses a side nobody knows", () => {
    expect(refusal(attempt(tacticalOf([]), { type: "retreat", sideId: "east" }))).toBe("unknownSide");
  });
});

describe("a side with nobody left", () => {
  const x = fighterAt("x", "north", 10, 8);
  const a = fighterOf("a", "south", { at: ctx.space.neighbours(x.at)[0] as Point });
  const down = (one: BattleFighter): BattleFighter => ({ ...one, activity: "down", woundsLeft: 0 });

  it("loses the battle at once where it is the band that came", () => {
    const beaten = (more: Partial<BattleFighter>) => {
      const state = run(tacticalOf([{ ...a, woundsLeft: 1 }, { ...fighterAt("b", "south", 4, 4), ...more }, x], { sideToAct: "north" }), { type: "activate", sideId: "north", fighterId: "x" });
      return after(USUAL_STRIKE.landsAfter, run(state, { type: "strike", sideId: "north", fighterId: "x", targetId: "a" }));
    };
    const last = beaten(down(a));
    expect(typesOf(last)).toEqual(["struck", "strikeRolled", "fighterDown", "battleWon"]);
    expect(last.state).toMatchObject({ phase: "over", battle: { winner: "north" } });
    expect(beaten({}).state.phase).toBe("fighting");
  });

  it("leaves the field to the band, which goes about on it until it is done there, and has won", () => {
    const taken = tacticalOf([a, down(x)], { phase: "walking" });
    const gone = attempt(taken, { type: "send", sideId: "south", fighterIds: ["a"], to: cell(4, 4) });
    expect(eventTypes(gone)).toEqual(["sent"]);
    const finished = attempt(taken, { type: "finish", sideId: "south" });
    expect(eventTypes(finished)).toEqual(["battleWon"]);
    expect((finished as Extract<TacticalOutcome, { ok: true }>).state).toMatchObject({ phase: "over", retreated: null, battle: { winner: "south" } });
  });

  it("is what being done with a battle takes: not while an enemy stands, whether they know of the band or not, a fight or no fight, nor twice", () => {
    const finish = (state: TacticalState, sideId = "south") => refusal(attempt(state, { type: "finish", sideId }));
    expect(finish(tacticalOf([a, x], { phase: "walking", unaware: ["x"] }))).toBe("enemyStanding");
    expect(finish(tacticalOf([a, down(x)], { phase: "walking" }), "north")).toBe("enemyStanding");
    expect(finish(tacticalOf([a, x]))).toBe("enemyStanding");
    expect(finish(tacticalOf([a, down(x)], { phase: "over" }))).toBe("wrongPhase");
  });
});

describe("ending a battle by hand", () => {
  const field = (more: Partial<TacticalState> = {}) => tacticalOf([fighterAt("a", "south", 10, 4), fighterAt("b", "south", 12, 4), fighterAt("x", "north", 10, 16)], more);
  const ended = (state: TacticalState, winnerId: string, fallen: Readonly<Record<string, string | null>>) => attempt(state, { type: "endAs", winnerId, fallen });
  const stateOf = (outcome: TacticalOutcome) => (outcome as Extract<TacticalOutcome, { ok: true }>).state;

  it("gives the field to the side named, those named falling in that order, and keeps the injuries settled for them", () => {
    const outcome = ended(field(), "south", { b: "lost-eye", x: null });
    expect(outcome).toMatchObject({ ok: true, events: [{ type: "endedByHand" }, { type: "fighterDown", fighterId: "b" }, { type: "fighterDown", fighterId: "x" }, { type: "battleWon", sideId: "south" }] });
    const state = stateOf(outcome);
    expect(state.phase).toBe("over");
    expect(state.battle.winner).toBe("south");
    expect(state.retreated).toBeNull();
    expect(state.battle.fighters.map(({ activity, woundsLeft }) => [activity, woundsLeft])).toEqual([["idle", 1], ["down", 0], ["down", 0]]);
    expect(state.battle.fallen).toEqual(["b", "x"]);
    expect(state.injuries).toEqual({ b: "lost-eye" });
    expect(state.takedowns).toEqual({});
  });

  it("has a losing side leave the field where any of it still stands, and not where nobody does", () => {
    const left = ended(field(), "north", { a: "dead" });
    expect(eventTypes(left)).toEqual(["endedByHand", "fighterDown", "retreated", "battleWon"]);
    expect(stateOf(left).retreated).toBe("south");
    const fell = ended(field(), "north", { a: null, b: null });
    expect(eventTypes(fell)).toEqual(["endedByHand", "fighterDown", "fighterDown", "battleWon"]);
    expect(stateOf(fell).retreated).toBeNull();
  });

  it("settles the injury of a fighter already down, who doesn't fall again", () => {
    const outcome = ended(tacticalOf([fighterAt("a", "south", 10, 4, { activity: "down", woundsLeft: 0 }), fighterAt("x", "north", 10, 16)]), "north", { a: "dead" });
    expect(eventTypes(outcome)).toEqual(["endedByHand", "battleWon"]);
    expect(stateOf(outcome).injuries).toEqual({ a: "dead" });
  });

  it("calls off a blow on its way, which changes nothing any more", () => {
    const x = fighterAt("x", "north", 10, 8, { wounds: 2 * BLOW, woundsLeft: 2 * BLOW });
    const a = fighterOf("a", "south", { at: ctx.space.neighbours(x.at)[0] as Point, stats: ONE_BLOW });
    const swung = run(run(tacticalOf([a, x]), { type: "activate", sideId: "south", fighterId: "a" }), { type: "strike", sideId: "south", fighterId: "a", targetId: "x" });
    const over = stateOf(ended(swung, "north", {}));
    const later = after(USUAL_STRIKE.endsAfter, over);
    expect(later.events).toEqual([]);
    expect(fighter(later.state, "x").woundsLeft).toBe(2 * BLOW);
    expect(ctx.playback.busy(over.battle)).toBe(false);
  });

  it("ends one in which the two sides haven't even met", () => {
    expect(stateOf(ended(field({ phase: "walking", round: 0 }), "south", { x: null }))).toMatchObject({ phase: "over", battle: { winner: "south" } });
  });

  it("refuses a battle that is over, and a side or a fighter nobody knows", () => {
    expect(refusal(ended(field({ phase: "over" }), "south", {}))).toBe("wrongPhase");
    expect(refusal(ended(field(), "east", {}))).toBe("unknownSide");
    expect(refusal(ended(field(), "south", { ghost: null }))).toBe("unknownFighter");
  });
});
