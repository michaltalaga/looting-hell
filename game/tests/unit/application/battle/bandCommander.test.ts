import { describe, expect, it } from "vitest";
import { BandCommander } from "../../../../src/application/battle/tactics/commander/bandCommander";
import type { Point } from "../../../../src/domain/battle/point";
import type { Stats } from "../../../../src/domain/model/stats";
import type { Prize } from "../../../../src/domain/battle/prize";
import type { Find } from "../../../../src/domain/battle/plunder";
import type { TacticalCommand } from "../../../../src/domain/battle/tacticalCommand";
import type { Deed, TacticalState } from "../../../../src/domain/battle/tacticalState";
import type { Weapon } from "../../../../src/domain/battle/weapon";
import { SeededRandom } from "../../../../src/infrastructure/random/seededRandom";
import { HexSpace } from "../../../../src/rules/battle/hexSpace";
import { AVERAGE, battleOf, boardOf, fighterOf, obstacleOn, tacticalContext, tacticalOf, weaponOf, struckFor, walkedBy } from "../../support/battleFixtures";

const board = boardOf();
const walled = boardOf({ obstacles: [obstacleOn({ x0: 0, z0: 11, x1: 20, z1: 13 })] });
const space = new HexSpace(board);
const cell = (x: number, z: number) => space.cellAt({ x, z }) as Point;
const [HERE, BEYOND, OUT] = [cell(10, 10), cell(10, 17), cell(10, 1)];
const beside = (at: Point, which = 0) => space.neighbours(at)[which] as Point;
const PRIZE: Prize = { propId: "strongbox", name: "the strongbox", sideId: "south", at: BEYOND, carrierId: null, wayOut: [OUT] };
const cup = (id: string, at: Point, more: Partial<Find> = {}): Find => ({ id, lootId: "cup", amount: 1, name: "the cup", propId: "cup", bulk: "pocket", worth: 45, at, carrierId: null, isKnown: true, ...more });
const SWORD = weaponOf("sword");
const BOW = weaponOf("bow", { reach: 14 });
/** Fells anybody it hits, and hits as often as anything can. */
const MAUL = weaponOf("maul", { damage: [99, 99] });
const HARDY: Stats = { ...AVERAGE, wounds: 10 };

interface Given {
  readonly more?: Partial<TacticalState>;
  readonly prize?: Partial<Prize>;
  /** What there is to be taken besides. */
  readonly finds?: readonly Find[];
  readonly on?: typeof board;
  readonly wounds?: Readonly<Record<string, number>>;
  /** Where somebody is on their way to. */
  readonly ways?: Readonly<Record<string, Point>>;
}

/** What the commander of the south orders with these about, all with swords unless told otherwise: whoever is named with an `x` is the enemy's. */
function orderOf(places: Readonly<Record<string, Point>>, arms: Readonly<Record<string, readonly Weapon[]>> = {}, { more = {}, prize, finds = [], on = board, wounds = {}, ways = {} }: Given = {}): TacticalCommand | null {
  const fighters = Object.entries(places).map(([id, at]) => fighterOf(id, id.startsWith("x") ? "north" : "south", { at, stats: HARDY, wounds: 10, woundsLeft: wounds[id] ?? 10, activity: wounds[id] === 0 ? "down" : "idle", route: ways[id] ? [ways[id]] : [] }));
  const armed = Object.fromEntries(fighters.map(({ id }) => [id, arms[id] ?? [SWORD]]));
  const state = tacticalOf(fighters, { battle: battleOf(fighters, { board: on, ...(prize ? { prize: { ...PRIZE, ...prize } } : {}), plunder: { sideId: "south", wayOut: [OUT], finds } }), arms: armed, ...more });
  return new BandCommander().decide(state, "south", tacticalContext(new SeededRandom(1), on));
}

const acting = (fighterId: string, ...did: readonly Deed[]) => ({ activation: { fighterId, did } });
const farness = (order: TacticalCommand | null, from: Point) => (order?.type === "walk" ? space.distance(order.to, from) : Number.NaN);

describe("the band's commander, before anybody has noticed the band", () => {
  const walking = { phase: "walking", round: 0, unaware: ["x"] } as const;

  it("has all of them attack whoever comes in sight, together", () => {
    expect(orderOf({ a: cell(9, 6), b: cell(11, 6), x: HERE }, {}, { more: walking })).toEqual({ type: "attack", sideId: "south", fighterIds: ["a", "b"], targetId: "x" });
  });

  it("leaves whoever goes by the band's permit alone, goes on past them, and has everybody wait while they read it", () => {
    const places = { a: cell(9, 6), b: cell(11, 6), x: HERE };
    const permit = { asking: ["x"], letBy: [], shown: null };
    expect(orderOf(places, {}, { more: { ...walking, permit }, prize: {} })).toMatchObject({ type: "send", fighterIds: ["a", "b"], to: BEYOND });
    expect(orderOf(places, {}, { more: { ...walking, permit: { ...permit, asking: [], letBy: ["x"] } }, prize: {} })).toMatchObject({ type: "send", to: BEYOND });
    const shown = { by: "x", to: "a", who: ["x"], stage: "read", left: 2 } as const;
    expect(orderOf(places, {}, { more: { ...walking, permit: { ...permit, shown } }, prize: {} })).toBeNull();
  });

  it("goes for what they came for while nobody is in sight, and home with it once they have it", () => {
    const places = { a: cell(9, 6), b: cell(11, 6), x: BEYOND };
    expect(orderOf(places, {}, { more: walking, prize: {}, on: walled })).toMatchObject({ type: "send", fighterIds: ["a", "b"], to: BEYOND });
    expect(orderOf(places, {}, { more: walking, prize: { carrierId: "a" }, on: walled })).toMatchObject({ type: "send", to: OUT });
    // What rests on something, such as in a bed, is taken up from beside that, where nobody can stand.
    expect(orderOf(places, {}, { more: walking, prize: { on: { propId: "bed", at: beside(BEYOND), turn: 0 } }, on: walled })).toMatchObject({ type: "send", to: BEYOND });
  });

  it("goes for the enemy where there is nothing to fetch, and ends the battle once none of them is left", () => {
    const places = { a: cell(9, 6), x: BEYOND };
    expect(orderOf(places, {}, { more: walking, on: walled })).toMatchObject({ type: "send", to: BEYOND });
    expect(orderOf(places, {}, { more: walking, on: walled, wounds: { x: 0 } })).toEqual({ type: "finish", sideId: "south" });
  });
});

describe("the band's commander, with things about worth taking", () => {
  const walking = { phase: "walking", round: 0, unaware: ["x"] } as const;
  const places = { a: cell(9, 6), b: cell(11, 6), x: BEYOND };
  const takes = (findId: string, ...fighterIds: string[]) => ({ type: "takeUp", sideId: "south", fighterIds, findId });

  it("sends for what they have seen that goes in a pocket while there is an enemy about, the dearest first", () => {
    const finds = [cup("cheap", cell(4, 6), { worth: 20 }), cup("dear", cell(16, 6)), cup("unseen", cell(5, 5), { worth: 500, isKnown: false }), cup("large", cell(5, 4), { worth: 300, bulk: "hands" })];
    expect(orderOf(places, {}, { more: walking, on: walled, finds })).toEqual(takes("dear", "a", "b"));
  });

  it("leaves whoever is after an enemy to it, also while that one is out of sight", () => {
    const finds = [cup("cup", cell(4, 6))];
    const after = { ...walking, hunts: { a: "x" } };
    expect(orderOf(places, {}, { more: after, on: walled, finds, ways: { a: cell(9, 9) } })).toBeNull();
    // Once they have come to where they last saw them, they look for things again.
    expect(orderOf(places, {}, { more: after, on: walled, finds })).toEqual(takes("cup", "a", "b"));
  });

  it("has nobody go about, or fight, with both hands full as long as there is an enemy", () => {
    const finds = [cup("large", HERE, { bulk: "hands", carrierId: "a" })];
    const putsDown = { type: "putDown", sideId: "south", fighterId: "a" };
    expect(orderOf(places, {}, { more: walking, on: walled, finds })).toEqual(putsDown);
    expect(orderOf({ a: HERE, x: beside(HERE) }, {}, { more: acting("a"), finds })).toEqual(putsDown);
    expect(orderOf(places, {}, { more: walking, on: walled, finds, wounds: { x: 0 } })).toEqual({ type: "finish", sideId: "south" });
  });

  it("sends for all there is once the field is theirs, and finishes when nothing is left that anybody has room for", () => {
    const finds = [cup("cup", cell(4, 6)), cup("large", cell(5, 4), { worth: 300, bulk: "hands", isKnown: false })];
    const alone = { more: walking, on: walled, wounds: { x: 0 } };
    expect(orderOf(places, {}, { ...alone, finds })).toEqual(takes("large", "a", "b"));
    const full = finds.map((find) => ({ ...find, carrierId: "a" }));
    expect(orderOf(places, {}, { ...alone, finds: full })).toEqual({ type: "finish", sideId: "south" });
    // Another as large is for whoever has their hands free.
    expect(orderOf(places, {}, { ...alone, finds: [...full, cup("another", cell(6, 4), { bulk: "hands" })] })).toEqual(takes("another", "b"));
  });
});

describe("the band's commander in a fight", () => {
  it("has whoever can strike act before those who can't", () => {
    expect(orderOf({ a: cell(10, 3), b: beside(HERE), x: HERE })).toEqual({ type: "activate", sideId: "south", fighterId: "b" });
    expect(orderOf({ a: cell(10, 3), b: beside(HERE), x: HERE }, {}, { more: { spent: ["b"] } })).toMatchObject({ type: "activate", fighterId: "a" });
  });

  it("strikes whom it can do the most to", () => {
    const places = { a: HERE, x: beside(HERE, 0), "x-hurt": beside(HERE, 3) };
    expect(orderOf(places, {}, { more: acting("a", walkedBy(1)), wounds: { "x-hurt": 1 } })).toEqual({ type: "strike", sideId: "south", fighterId: "a", targetId: "x-hurt" });
  });

  it("walks up to an enemy to strike by hand where it fells them, but not into more blows than it can strike itself", () => {
    const places = { a: cell(10, 7), x: HERE };
    expect(farness(orderOf(places, {}, { more: acting("a"), wounds: { x: 1 } }), HERE)).toBe(1);
    expect(farness(orderOf(places, {}, { more: acting("a") }), HERE)).toBeGreaterThan(1);
  });

  it("has whoever shoots stay out of the enemy's reach", () => {
    const shooter = orderOf({ a: cell(10, 7), x: HERE }, { a: [BOW], x: [MAUL] }, { more: acting("a") });
    // As far as the points for the walk and one blow get them.
    expect(farness(shooter, HERE)).toBeGreaterThan(HARDY["points"]! - MAUL.stats["points"]! + 1);
  });

  it("goes on towards those it hears but doesn't see", () => {
    const order = orderOf({ a: cell(10, 6), x: BEYOND }, {}, { more: acting("a"), on: boardOf({ obstacles: [obstacleOn({ x0: 6, z0: 11, x1: 14, z1: 13 })] }) });
    expect(farness(order, BEYOND)).toBeLessThan(space.distance(cell(10, 6), BEYOND));
  });

  it("has whoever carries what they came for make for the way out", () => {
    const order = orderOf({ a: cell(10, 8), x: cell(10, 14) }, {}, { more: acting("a"), prize: { carrierId: "a" } });
    expect(farness(order, OUT)).toBeLessThan(space.distance(cell(10, 8), OUT));
  });

  it("has nothing left to say to whoever has struck, to the other side's turn, or with everybody spent", () => {
    const places = { a: beside(HERE), x: HERE };
    expect(orderOf(places, {}, { more: acting("a", struckFor(4)) })).toBeNull();
    expect(orderOf(places, {}, { more: { sideToAct: "north" } })).toBeNull();
    expect(orderOf(places, {}, { more: { spent: ["a"] } })).toBeNull();
  });
});
