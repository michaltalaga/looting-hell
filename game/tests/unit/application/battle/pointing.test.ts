import { describe, expect, it } from "vitest";
import { OrdersAhead } from "../../../../src/application/battle/tactics/ordersAhead";
import { Chosen } from "../../../../src/application/battle/tactics/player/chosen";
import { Pointing } from "../../../../src/application/battle/tactics/player/pointing";
import { Sight } from "../../../../src/application/battle/tactics/player/sight";
import type { BoardIntent } from "../../../../src/application/battle/tactics/tacticalIntent";
import type { Find } from "../../../../src/domain/battle/plunder";
import type { Point } from "../../../../src/domain/battle/point";
import type { Prize } from "../../../../src/domain/battle/prize";
import type { TacticalState } from "../../../../src/domain/battle/tacticalState";
import { HexSpace } from "../../../../src/rules/battle/hexSpace";
import { boardOf } from "../../support/battleFixtures";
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
