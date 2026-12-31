import { describe, expect, it } from "vitest";
import { handleTacticalCommand } from "../../../../../src/application/battle/tactics/tacticalCommands";
import type { BattleFighter } from "../../../../../src/domain/battle/battleState";
import { noticed } from "../../../../../src/domain/battle/noticing";
import { oddsOf } from "../../../../../src/domain/battle/strikes";
import type { TacticalState } from "../../../../../src/domain/battle/tacticalState";
import type { Trait } from "../../../../../src/domain/battle/trait";
import type { Weapon } from "../../../../../src/domain/battle/weapon";
import { obstacleOn, tacticalContext, tacticalOf, weaponOf } from "../../../support/battleFixtures";
import { SOUTH } from "../../../support/battlefield";
import { ails, fightWith, HITTING, MISSING, one, orderedToStrike, refusalOf, strikes, sturdy, told, traitOf } from "../../../support/traitsAtWork";

const context = tacticalContext(HITTING());
const TEN = weaponOf("knife", { damage: [10, 10] });
const BOW = weaponOf("bow", { reach: 10, damage: [10, 10] });

/** Somebody with a trait of their own and this weapon, before one enemy, and these others. */
function owner(trait: Trait, weapon: Weapon, { x = [10, 9], others = [], victim = {}, more = {} }: { readonly x?: readonly [number, number]; readonly others?: readonly BattleFighter[]; readonly victim?: Partial<BattleFighter>; readonly more?: Partial<TacticalState> } = {}): TacticalState {
  return fightWith([sturdy("a", "south", 10, 8, context, { traits: [trait] }), sturdy("x", "north", ...x, context, victim), ...others], { a: [weapon] }, more);
}
const oddsAt = (state: TacticalState, by = "a", at = "x", asked?: Trait) => oddsOf(state, one(state, by), one(state, at), state.arms[by]?.[0] ?? context.tactics.unarmed, context, asked);

describe("a stab in the back", () => {
  const STAB = traitOf("stab", { times: 2 }, { with: ["knife"] });
  const stunned = { ails: [{ kind: "stunned", rounds: 1, by: "a" }] } as const;

  it("never misses somebody who is stunned, or hasn't noticed them, and does so many times the damage", () => {
    const surely = { hitChance: 1, damage: { least: 20, most: 20 } };
    expect(oddsAt(owner(STAB, TEN, { victim: stunned }))).toMatchObject(surely);
    expect(oddsAt(owner(STAB, TEN, { more: { unaware: ["x"] } }))).toMatchObject(surely);
    expect(oddsAt(owner(STAB, TEN, { more: { activation: { fighterId: "a", did: [], isFree: true } } }))).toMatchObject(surely);
    expect(one(strikes(owner(STAB, TEN, { victim: stunned }), {}, tacticalContext(MISSING())).state, "x").woundsLeft).toBe(10);
  });

  it("is a plain blow at anybody who sees it coming, or with another weapon", () => {
    const plain = oddsAt(fightWith([sturdy("a", "south", 10, 8, context), sturdy("x", "north", 10, 9, context)], { a: [TEN] }));
    expect(oddsAt(owner(STAB, TEN))).toEqual(plain);
    expect(oddsAt(owner(STAB, { ...TEN, id: "ladle" }, { victim: stunned })).damage).toEqual({ least: 10, most: 10 });
  });
});

describe("a shot in the leg", () => {
  const LAME = traitOf("lame", { share: 0.5, steps: 0.5 }, { with: ["bow"] });

  it("does half the damage, and has whoever is hit get half as far in the turn they have next, and no longer", () => {
    const { state } = strikes(owner(LAME, BOW, { x: [10, 14] }), { trait: LAME.id });
    expect(one(state, "x").woundsLeft).toBe(25);
    const steps = (now: TacticalState) => context.tactics.means(one(now, "x"), now.battle).steps;
    const whole = context.tactics.means(sturdy("x", "north", 10, 14, context), state.battle).steps;
    expect(steps(state)).toBeCloseTo(whole / 2, 5);
    const acted = handleTacticalCommand({ ...state, sideToAct: "north", activation: { fighterId: "x", did: [] } }, { type: "endActivation", sideId: "north" }, context);
    expect(acted.ok && steps(acted.state)).toBe(whole);
  });
});

describe("a rap on the knuckles", () => {
  const NUMB = traitOf("numb", { skill: 2 }, { with: ["ladle"] });
  const LADLE = weaponOf("ladle", { damage: [1, 1] });

  it("comes with every hit, and has whoever is hit strike worse in the turn they have next", () => {
    const before = oddsAt(owner(NUMB, LADLE), "x", "a").hitChance;
    const { state } = strikes(owner(NUMB, LADLE));
    expect(ails(state, "x", "numb")).toMatchObject({ amount: 2, by: "a" });
    expect(oddsAt(state, "x", "a").hitChance).toBeCloseTo(before - 0.2, 5);
    expect(ails(strikes(owner(NUMB, LADLE), {}, tacticalContext(MISSING())).state, "x", "numb")).toBeUndefined();
  });
});

describe("one at their best in the thick of it", () => {
  const SURROUND = traitOf("surround", { share: 0.2 });
  const beside = (count: number) => context.space.neighbours(one(owner(SURROUND, TEN), "a").at).slice(0, count);

  it("strikes harder for each enemy beside them after the first, but not for friends, the fallen, or enemies further off", () => {
    const damageAmong = (others: readonly BattleFighter[]) => {
      const [at] = beside(1);
      return oddsAt(fightWith([sturdy("a", "south", 10, 8, context, { traits: [SURROUND] }), sturdy("x", "north", 10, 9, context, { at }), ...others], { a: [TEN] })).damage.least;
    };
    const more = (sideId: string, state: Partial<BattleFighter> = {}) => beside(3).slice(1).map((at, index) => sturdy(`o${index}`, sideId, 4, 4, context, { at, ...state }));
    expect(damageAmong([])).toBe(10);
    expect(damageAmong(more("north").slice(0, 1))).toBe(12);
    expect(damageAmong(more("north"))).toBe(14);
    expect(damageAmong(more("south"))).toBe(10);
    expect(damageAmong(more("north", { activity: "down", woundsLeft: 0 }))).toBe(10);
    expect(damageAmong([sturdy("far", "north", 10, 14, context)])).toBe(10);
  });
});

describe("a handful of nails", () => {
  const NAILS = traitOf("nails", { share: 0.5, metres: 6, degrees: 60 }, { with: ["gun"] });
  const GUN = weaponOf("gun", { reach: 10, damage: [10, 10] });
  const crowd = [sturdy("behind", "north", 10, 13, context), sturdy("friend", "south", 11, 11, context), sturdy("aside", "north", 16, 8, context), sturdy("far", "north", 10, 17, context), sturdy("back", "north", 10, 4, context)];

  it("goes into everybody before whoever shoots, friends too, but not to the side, behind them or far off", () => {
    const { state, events } = strikes(owner(NAILS, GUN, { x: [10, 11], others: crowd }), { trait: NAILS.id });
    expect(told(events, "struck").map(({ defenderId }) => defenderId).toSorted()).toEqual(["behind", "friend", "x"]);
    expect(["x", "behind", "friend"].map((id) => one(state, id).woundsLeft)).toEqual([25, 25, 25]);
    expect(["aside", "far", "back"].map((id) => one(state, id).woundsLeft)).toEqual([30, 30, 30]);
  });

  it("is shot at nobody further off than the nails fly, though a bullet gets there", () => {
    const state = owner(NAILS, GUN, { x: [10, 17] });
    expect(refusalOf(orderedToStrike(state, { trait: NAILS.id }, context))).toBe("tooFar");
    expect(refusalOf(orderedToStrike(state, {}, context))).toBeNull();
  });

  it("is stopped by a wall", () => {
    const walled = tacticalContext(HITTING(), { ...tacticalOf([]).battle.board, obstacles: [obstacleOn({ x0: 10.5, z0: 9.5, x1: 11.6, z1: 10.5 })] });
    const state = owner(NAILS, GUN, { x: [10, 11], others: [sturdy("hidden", "north", 11.7, 12.5, walled)] });
    expect(walled.space.canSee(one(state, "a").at, one(state, "hidden").at)).toBe(false);
    expect(told(strikes(state, { trait: NAILS.id }, walled).events, "struck").map(({ defenderId }) => defenderId)).toEqual(["x"]);
    expect(told(strikes(state, { trait: NAILS.id }).events, "struck").map(({ defenderId }) => defenderId)).toEqual(["x", "hidden"]);
  });
});

describe("somebody who walks softly", () => {
  const watched = (z: number, traits: readonly Trait[]) => tacticalOf([sturdy("a", "south", 10, z, context, { traits }), sturdy("x", "north", 10, 15, context, { facing: SOUTH })], { phase: "walking", unaware: ["x"], watches: [["x"]] });

  it("is noticed only from nearer by", () => {
    const soft = [traitOf("unseen", { share: 0.5 })];
    const from = context.tactics.noticesWithin * context.space.metresAStep;
    const nearly = 15 - from * 0.8;
    expect(noticed(watched(nearly, []), context)).toMatchObject({ type: "noticed", whom: "a" });
    expect(noticed(watched(nearly, soft), context)).toBeNull();
    expect(noticed(watched(15 - from * 0.35, soft), context)).toMatchObject({ whom: "a" });
  });
});
