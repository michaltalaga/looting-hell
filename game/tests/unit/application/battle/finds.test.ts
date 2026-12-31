import { describe, expect, it } from "vitest";
import { findSigns, wayOutFor } from "../../../../src/application/battle/tactics/goalSign";
import type { Find, Plunder } from "../../../../src/domain/battle/plunder";
import { carriedBy, findsHome } from "../../../../src/domain/battle/plunder";
import type { Point } from "../../../../src/domain/battle/point";
import type { TacticalCommand } from "../../../../src/domain/battle/tacticalCommand";
import type { TacticalState } from "../../../../src/domain/battle/tacticalState";
import type { TacticalKnowledge } from "../../../../src/domain/battle/ports/tacticalRules";
import { FreeSpace } from "../../../../src/rules/battle/free/freeSpace";
import { BandOnFoot } from "../../../../src/rules/battle/freeWalk/bandOnFoot";
import { HexSpace } from "../../../../src/rules/battle/hexSpace";
import { USUAL_PACE } from "../../../../src/rules/battle/tactics/paces";
import { StandardTacticalRules } from "../../../../src/rules/battle/tactics/standardTacticalRules";
import { TacticalAi } from "../../../../src/rules/battle/tactics/tacticalAi";
import { boardOf, GOALS, obstacleOn, SURE_HANDS, weaponOf } from "../../support/battleFixtures";
import { battleOnFoot, LOOK } from "../../support/battleOnFoot";

const board = boardOf();
const walled = boardOf({ obstacles: [obstacleOn({ x0: 0, z0: 11, x1: 20, z1: 13 })] });
const space = new HexSpace(board);
const cell = (x: number, z: number) => space.cellAt({ x, z }) as Point;
const [HERE, FAR, OUT] = [cell(10, 10), cell(3, 18), cell(10, 1)];
/** Cells side by side for so many things to lie on. */
const row = (count: number) => Array.from({ length: count }, (_, index) => cell(6 + 1.2 * index, 10));
const MIGHTY = weaponOf("maul", { damage: [9, 9] });

const cup = (id: string, at: Point, more: Partial<Find> = {}): Find => ({ id, lootId: "cup", amount: 1, name: "the cup", propId: "cup", bulk: "pocket", worth: 45, at, carrierId: null, isKnown: true, ...more });
const painting = (id: string, at: Point, more: Partial<Find> = {}): Find => cup(id, at, { lootId: "painting", name: "the painting", bulk: "hands", worth: 120, ...more });

/** What a battle goes by where nobody stands on cells. */
function onFreeGround() {
  const free = new FreeSpace(board);
  return { space: free, walk: new BandOnFoot(board, free, () => USUAL_PACE, new StandardTacticalRules()) };
}

/** A battle in which these lie about, or are on somebody already. */
function battle(places: Readonly<Record<string, Point>>, finds: readonly Find[], more: Partial<TacticalState> = {}, on = board, rules: Partial<TacticalKnowledge> = {}) {
  const plunder: Plunder = { sideId: "south", wayOut: [OUT, cell(8, 1)], finds };
  const field = battleOnFoot(places, { board: on, plunder }, more, rules);
  const { session } = field;
  const has = (id: string) => carriedBy(session.state.battle, { id }).map((find) => find.id);
  const home = () => findsHome(session.state.battle).map((find) => find.id);
  const order = (command: TacticalCommand) => session.dispatch(command);
  const refusal = (command: TacticalCommand) => {
    const outcome = order(command);
    return outcome.ok ? null : outcome.refusal.code;
  };
  return { ...field, has, home, order, refusal, take: (findId: string, ...fighterIds: string[]) => refusal({ type: "takeUp", sideId: "south", fighterIds, findId }) };
}

describe("things worth taking, while the band walks about freely", () => {
  it("are known of only once one of the band has seen them, and then for good", () => {
    const unknown = cup("cup", cell(10, 17), { isKnown: false });
    const hidden = battle({ a: cell(10, 6), x: FAR }, [unknown], {}, walled);
    hidden.until(() => false);
    expect(findSigns(hidden.session.state, "south")).toEqual([]);
    const { session, until, told } = battle({ a: cell(10, 6), x: FAR }, [unknown]);
    expect(until(() => told("findsSeen").length > 0)).toBe(true);
    expect(told("findsSeen")).toEqual([{ type: "findsSeen", by: "a", findIds: ["cup"] }]);
    expect(findSigns(session.state, "south")).toMatchObject([{ id: "cup", worth: "45 gold" }]);
    expect(findSigns(session.state, "north")).toEqual([]);
  });

  it("are each taken up by one of those sent for it, the nearest with room", () => {
    const { take, until, has, told, session } = battle({ a: cell(10, 3), b: cell(10, 6), x: FAR }, [painting("one", HERE), painting("other", cell(13, 10), { carrierId: "b" })]);
    expect(take("one", "a", "b")).toBeNull();
    expect(until(() => has("a").length > 0)).toBe(true);
    expect(has("b")).toEqual(["other"]);
    expect(told("findTaken")).toEqual([{ type: "findTaken", findId: "one", fighterId: "a" }]);
    expect(findSigns(session.state, "south")).toEqual([]);
  });

  it("are come to first by the nearest who takes them up, who isn't kept from them by the others sent along", () => {
    const { take, until, fighter, has } = battle({ far: cell(10, 3), full: cell(10, 8), near: cell(10, 7), x: FAR }, [painting("one", HERE), painting("other", cell(13, 10), { carrierId: "full" })]);
    expect(take("one", "far", "full", "near")).toBeNull();
    expect(space.sameCell(fighter("near").route.at(-1)!, HERE)).toBe(true);
    expect(until(() => has("near").length > 0)).toBe(true);
  });

  it("are taken up one after the other, however near to each other they lie", () => {
    const { take, until, has } = battle({ a: { x: 10, z: 4 }, x: FAR }, [cup("one", { x: 10, z: 10 }), cup("other", { x: 10.6, z: 10.3 })], {}, board, onFreeGround());
    for (const id of ["one", "other"]) {
      expect(take(id, "a"), id).toBeNull();
      expect(until(() => has("a").includes(id)), id).toBe(true);
    }
  });

  it("go into the pockets while there is room in them, and one alone into both hands", () => {
    const cells = row(6);
    const { take, until, has } = battle({ a: cell(10, 6), x: FAR }, [...cells.slice(0, 4).map((at, index) => cup(`cup-${index}`, at)), painting("p-0", cells[4]!), painting("p-1", cells[5]!)]);
    for (const [id, count] of [["cup-0", 1], ["cup-1", 2], ["cup-2", 3], ["p-0", 4]] as const) {
      expect(take(id, "a"), id).toBeNull();
      expect(until(() => has("a").length === count), id).toBe(true);
    }
    expect(take("cup-3", "a")).not.toBeNull();
    expect(take("p-1", "a")).not.toBeNull();
  });

  it("are gone round by whoever has no room for them", () => {
    const { send, until, has, arrived, fighter } = battle({ a: cell(10, 6), x: FAR }, [painting("one", HERE), painting("other", FAR, { carrierId: "a" })]);
    let nearest = Infinity;
    send(cell(10, 14), "a");
    expect(until(arrived("a"), () => {
      const { at } = fighter("a");
      nearest = Math.min(nearest, Math.hypot(at.x - HERE.x, at.z - HERE.z));
    })).toBe(true);
    expect(nearest).toBeGreaterThan(0.55);
    expect(has("a")).toEqual(["other"]);
  });

  it("slow down whoever has one in both hands, and nobody for what is in their pockets", () => {
    const secondsWith = (find: Find) => {
      const { send, until, arrived } = battle({ a: cell(4, 6), x: FAR }, [{ ...find, carrierId: "a" }]);
      let seconds = 0;
      send(cell(14, 6), "a");
      until(arrived("a"), () => {
        seconds += LOOK;
      });
      return seconds;
    };
    expect(secondsWith(painting("p", HERE))).toBeGreaterThan(secondsWith(cup("c", HERE)) * 1.2);
  });

  it("have whoever has their hands full put it down before they attack", () => {
    const { refusal, has, session, until } = battle({ a: cell(10, 6), x: HERE }, [painting("p", FAR, { carrierId: "a" })]);
    const attack: TacticalCommand = { type: "attack", sideId: "south", fighterIds: ["a"], targetId: "x" };
    expect(refusal(attack)).toBe("handsFull");
    expect(refusal({ type: "putDown", sideId: "south", fighterId: "a" })).toBeNull();
    expect(has("a")).toEqual([]);
    const [{ at }] = session.state.battle.plunder!.finds as [Find];
    expect(space.distance(at, cell(10, 6))).toBe(1);
    until(() => false);
    expect(has("a")).toEqual([]);
    expect(refusal({ type: "putDown", sideId: "south", fighterId: "a" })).toBe("handsFree");
    expect(refusal(attack)).toBeNull();
  });
});

describe("something put down", () => {
  it("lies far enough off on ground without cells for nobody to have it again at once", () => {
    const { refusal, has, until } = battle({ a: { x: 10, z: 10 }, x: FAR }, [painting("p", FAR, { carrierId: "a" })], {}, board, onFreeGround());
    expect(refusal({ type: "putDown", sideId: "south", fighterId: "a" })).toBeNull();
    until(() => has("a").length > 0);
    expect(has("a")).toEqual([]);
  });

  it("lies beyond those who stand round in a crowd, and not under whoever put it down, who would have it again at once", () => {
    const round = space.neighbours(HERE);
    const { refusal, has, session, until } = battle({ a: HERE, ...Object.fromEntries(round.map((at, index) => [`f${index}`, at])), x: FAR }, [painting("p", FAR, { carrierId: "a" })]);
    expect(refusal({ type: "putDown", sideId: "south", fighterId: "a" })).toBeNull();
    const [{ at }] = session.state.battle.plunder!.finds as [Find];
    expect(space.distance(at, HERE)).toBe(2);
    until(() => false);
    expect(has("a")).toEqual([]);
  });
});

describe("things worth taking, in a fight", () => {
  const fighting = { phase: "fighting", round: 1 } as const;
  const beside = (at: Point) => space.neighbours(at).at(-1) as Point;

  it("keep whoever has one in both hands from striking, until they have put it down, which costs them nothing", () => {
    const { order, refusal, fighter, until } = battle({ a: HERE, x: beside(HERE) }, [painting("p", FAR, { carrierId: "a" })], { ...fighting, arms: { a: [MIGHTY] } }, board, SURE_HANDS);
    const strike: TacticalCommand = { type: "strike", sideId: "south", fighterId: "a", targetId: "x" };
    order({ type: "activate", sideId: "south", fighterId: "a" });
    expect(refusal(strike)).toBe("handsFull");
    expect(refusal({ type: "putDown", sideId: "south", fighterId: "a" })).toBeNull();
    expect(refusal(strike)).toBeNull();
    expect(until(() => fighter("x").activity === "down")).toBe(true);
  });

  it("are taken up by whoever walks onto one, never by the enemy", () => {
    const { order, until, has } = battle({ a: cell(10, 7), x: cell(10, 14) }, [cup("cup", HERE)], fighting);
    order({ type: "activate", sideId: "south", fighterId: "a" });
    order({ type: "walk", sideId: "south", fighterId: "a", to: HERE });
    expect(until(() => has("a").length === 1)).toBe(true);
    const other = battle({ a: FAR, x: cell(10, 12) }, [cup("cup", HERE)], { ...fighting, sideToAct: "north" });
    other.order({ type: "activate", sideId: "north", fighterId: "x" });
    expect(other.refusal({ type: "walk", sideId: "north", fighterId: "x", to: HERE })).not.toBeNull();
  });

  it("fall round whoever has them as they fall, each on a hex of its own, for others to take up", () => {
    const { session, order, until, told, fighter } = battle({ a: HERE, b: cell(10, 3), x: beside(HERE) }, [painting("p", FAR, { carrierId: "a" }), cup("one", FAR, { carrierId: "a" }), cup("two", FAR, { carrierId: "a" })], { ...fighting, sideToAct: "north", arms: { x: [MIGHTY] } }, board, SURE_HANDS);
    order({ type: "activate", sideId: "north", fighterId: "x" });
    order({ type: "strike", sideId: "north", fighterId: "x", targetId: "a" });
    expect(until(() => fighter("a").activity === "down" && !session.busy)).toBe(true);
    const { finds } = session.state.battle.plunder!;
    expect(told("findsDropped")).toHaveLength(1);
    expect(finds.map(({ carrierId }) => carrierId)).toEqual([null, null, null]);
    expect(new Set(finds.map(({ at }) => `${at.x} ${at.z}`)).size).toBe(3);
    for (const { at } of finds) {
      expect(space.distance(at, HERE)).toBeLessThanOrEqual(2);
      expect(space.sameCell(at, fighter("x").at)).toBe(false);
    }
  });

  it("don't bring the enemy upon anybody", () => {
    const { session, order } = battle({ a: space.neighbours(HERE)[0] as Point, x: HERE }, [painting("p", FAR, { carrierId: "a" })], { ...fighting, sideToAct: "north", arms: { x: [MIGHTY] } }, board, SURE_HANDS);
    order({ type: "activate", sideId: "north", fighterId: "x" });
    expect(new TacticalAi().decide(session.state, "north", session.context)).toMatchObject({ type: "strike", targetId: "a" });
  });
});

describe("what comes home of all that was taken", () => {
  const FINDS = [painting("in-hands", FAR, { carrierId: "a" }), cup("in-pocket", FAR, { carrierId: "a" }), painting("at-the-way-out", FAR, { carrierId: "b" }), cup("left-lying", HERE)];
  const places = { a: cell(10, 8), b: OUT, x: FAR };

  it("is all that anybody has on them, once the field is theirs, and nothing that still lies there", () => {
    const { order, home, fell } = battle(places, FINDS);
    fell("x");
    order({ type: "finish", sideId: "south" });
    expect(home()).toEqual(["in-hands", "in-pocket", "at-the-way-out"]);
  });

  it("is what they have in their pockets as they run, and in both hands only once they are at the way out", () => {
    const { order, home, session } = battle(places, FINDS);
    expect(wayOutFor(session.state, "south", GOALS)).toEqual([OUT, cell(8, 1)]);
    order({ type: "retreat", sideId: "south" });
    expect(home()).toEqual(["in-pocket", "at-the-way-out"]);
  });

  it("is nothing of what the fallen had", () => {
    const { order, home, fell } = battle(places, FINDS);
    fell("a", "x");
    order({ type: "finish", sideId: "south" });
    expect(home()).toEqual(["at-the-way-out"]);
  });

  it("is as much as they have room for where a battle is ended by hand", () => {
    const { order, home } = battle({ a: cell(10, 8), x: FAR }, [...row(5).map((at, index) => cup(`cup-${index}`, at)), painting("p-0", cell(4, 12)), painting("p-1", cell(4, 14))]);
    order({ type: "endAs", winnerId: "south", fallen: {} });
    expect(home()).toHaveLength(4);
    expect(home().filter((id) => id.startsWith("p-"))).toHaveLength(1);
  });
});
