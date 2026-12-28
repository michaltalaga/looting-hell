import { describe, expect, it } from "vitest";
import { OrdersAhead } from "../../../../src/application/battle/tactics/ordersAhead";
import { Chosen } from "../../../../src/application/battle/tactics/player/chosen";
import { Highlights } from "../../../../src/application/battle/tactics/player/highlights";
import { Pointing } from "../../../../src/application/battle/tactics/player/pointing";
import { Sight } from "../../../../src/application/battle/tactics/player/sight";
import type { BoardIntent } from "../../../../src/application/battle/tactics/tacticalIntent";
import type { Find } from "../../../../src/domain/battle/plunder";
import type { Point } from "../../../../src/domain/battle/point";
import type { Prize } from "../../../../src/domain/battle/prize";
import type { TacticalState } from "../../../../src/domain/battle/tacticalState";
import type { Weapon } from "../../../../src/domain/battle/weapon";
import { HexSpace } from "../../../../src/rules/battle/hexSpace";
import { boardOf, weaponOf } from "../../support/battleFixtures";
import { battleOnFoot } from "../../support/battleOnFoot";

const SIDE = "south";
const board = boardOf();
const space = new HexSpace(board);
const cell = (x: number, z: number) => space.cellAt({ x, z }) as Point;
const [HERE, THERE, UNSEEN, BARE, FAR] = [cell(10, 10), cell(6, 10), cell(14, 10), cell(10, 5), cell(3, 18)];
const cup = (id: string, at: Point, more: Partial<Find> = {}): Find => ({ id, lootId: "cup", amount: 1, name: "the cup", propId: "cup", bulk: "pocket", worth: 45, at, carrierId: null, isKnown: true, ...more });
const PRIZE: Prize = { propId: "strongbox", name: "the strongbox", sideId: SIDE, at: THERE, carrierId: null, wayOut: [] };
const at = (point: Point): BoardIntent => ({ type: "pointAtCell", at: point });

/** Whether each of these is a thing to do something with, as the player points at it. */
function areThings(pointings: readonly (BoardIntent | null)[], { finds = [cup("cup", HERE), cup("unknown", UNSEEN, { isKnown: false })], prize = PRIZE, ...more }: { finds?: readonly Find[]; prize?: Prize } & Partial<TacticalState> = {}, places: Readonly<Record<string, Point>> = { a: cell(10, 3), x: FAR }) {
  const { session } = battleOnFoot(places, { board, prize, plunder: { sideId: SIDE, wayOut: [], finds } }, more);
  const sight = new Sight(session, SIDE);
  const orders = new OrdersAhead({ session, sideId: SIDE, seen: () => sight.enemies });
  const pointing = new Pointing(session, SIDE, { sight, orders, chosen: new Chosen(session, SIDE, orders) });
  return pointings.map((each) => {
    pointing.considers(each);
    return pointing.isAtThing;
  });
}

const BLADE = weaponOf("blade", 1, 2, 3, 2, 4);
const BOW: Weapon = { ...weaponOf("bow", 8, 1, 3, 2, 4), shoots: "arrow" };

/** What a click on the enemy would do, for those of the band picked: `a` right beside them with a blade, `b` a few steps off and `c` across the board, each with the arms given. */
function attacks(arms: Readonly<Record<string, readonly Weapon[]>>, picked: readonly string[], more: Partial<TacticalState> = {}) {
  const { session } = battleOnFoot({ a: cell(10, 9), b: cell(10, 5), c: cell(3, 18), x: HERE }, { board }, { arms, ...more });
  const sight = new Sight(session, SIDE);
  const orders = new OrdersAhead({ session, sideId: SIDE, seen: () => sight.enemies });
  const chosen = new Chosen(session, SIDE, orders);
  const pointing = new Pointing(session, SIDE, { sight, orders, chosen });
  const lit = new Highlights(session, SIDE, { sight, chosen, pointing, orders });
  if (session.state.phase === "fighting") orders.choose(picked[0] as string);
  // Everybody is picked at first, and one picked once more is taken out again.
  else if (picked.length > 0) chosen.pick(picked);
  else for (const { id } of session.state.battle.fighters) chosen.pickOne(id, true);
  pointing.considers({ type: "pointAtFighter", fighterId: "x" });
  return lit.now.pointed?.does ?? null;
}

describe("an enemy the player points at", () => {
  it("is to be struck by hand or shot at, as the strike on offer is, while the band walks about", () => {
    expect(attacks({ a: [BLADE], b: [BOW] }, ["a"])).toBe("strike");
    expect(attacks({ a: [BLADE], b: [BOW] }, ["b"])).toBe("shoot");
  });

  it("is to be attacked as whoever reaches them first will, where nobody does yet", () => {
    expect(attacks({ c: [BLADE] }, ["c"])).toBe("strike");
    expect(attacks({ c: [BLADE, BOW] }, ["c"])).toBe("shoot");
  });

  it("is no one to attack with nobody picked", () => {
    expect(attacks({ a: [BLADE] }, [])).toBeNull();
  });

  it("is to be attacked in a fight as the one acting can from where they stand, and not at all where nothing of theirs reaches", () => {
    const fight = { phase: "fighting", round: 1 } as const;
    const arms = { a: [BLADE], b: [BOW], c: [BLADE] };
    expect(attacks(arms, ["a"], fight)).toBe("strike");
    expect(attacks(arms, ["b"], fight)).toBe("shoot");
    expect(attacks(arms, ["c"], fight)).toBeNull();
  });
});

describe("what the player points at", () => {
  it("is a thing to do something with where it is a door, or a find or the prize to be taken, by its sign too", () => {
    expect(areThings([at(HERE), at(THERE), { type: "pointAtFind", findId: "cup" }, { type: "pointAtDoor", doorId: "door" }])).toEqual([true, true, true, true]);
  });

  it("is none on bare ground, at a fighter or at nothing, nor where only the player doesn't know of one", () => {
    expect(areThings([at(BARE), at(UNSEEN), { type: "pointAtFighter", fighterId: "a" }, null])).toEqual([false, false, false, false]);
  });

  it("is none any more once somebody has it, nor is what another side has come for", () => {
    expect(areThings([at(HERE), at(THERE)], { finds: [cup("cup", HERE, { carrierId: "a" })], prize: { ...PRIZE, carrierId: "a" } })).toEqual([false, false]);
    expect(areThings([at(THERE)], { prize: { ...PRIZE, sideId: "north" } })).toEqual([false]);
  });

  it("is whoever stands on the thing's cell in a fight, as a click is for them", () => {
    expect(areThings([at(HERE), at(THERE)], { phase: "fighting", round: 1 }, { a: HERE, x: FAR })).toEqual([false, true]);
  });
});
