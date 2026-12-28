import { describe, expect, it } from "vitest";
import { goalSign, wayOutFor } from "../../../../src/application/battle/tactics/goalSign";
import { TacticalSession } from "../../../../src/application/battle/tactics/tacticalSession";
import type { BattleFighter } from "../../../../src/domain/battle/battleState";
import { findBattleFighter } from "../../../../src/domain/battle/battleState";
import type { Point } from "../../../../src/domain/battle/point";
import type { Prize } from "../../../../src/domain/battle/prize";
import type { TacticalSessionEvent } from "../../../../src/domain/battle/tacticalEvents";
import type { TacticalState } from "../../../../src/domain/battle/tacticalState";
import { SimpleEventBus } from "../../../../src/infrastructure/events/simpleEventBus";
import { SeededRandom } from "../../../../src/infrastructure/random/seededRandom";
import { HexSpace } from "../../../../src/rules/battle/hexSpace";
import { TacticalAi } from "../../../../src/rules/battle/tactics/tacticalAi";
import { battleOf, boardOf, fighterOf, tacticalContext, tacticalOf, weaponOf } from "../../support/battleFixtures";

const FRAME = 0.05;
/** Longer than any walk over this board takes, in seconds. */
const LONG_ENOUGH = 60;
/** Nobody's middle comes nearer than this to where the prize lies, in metres, but whoever takes it up. */
const CLEAR = 0.55;
const board = boardOf();
const space = new HexSpace(board);
const cell = (x: number, z: number) => space.cellAt({ x, z }) as Point;
const [HERE, BEYOND, FAR, OUT] = [cell(10, 10), cell(10, 14), cell(3, 18), cell(10, 1)];
const PRIZE: Prize = { propId: "strongbox", name: "the strongbox", sideId: "south", at: HERE, carrierId: null, wayOut: [OUT, cell(8, 1)] };
const MIGHTY = weaponOf("maul", 1, 9, 9, 9, 9);
const apart = (one: Point, other: Point) => Math.hypot(one.x - other.x, one.z - other.z);

/** A battle for the prize between these: whoever is named with an `x` keeps watch over it, or fights for it. */
function battle(places: Readonly<Record<string, Point>>, more: Partial<TacticalState> = {}, prize: Partial<Prize> = {}) {
  const random = new SeededRandom(4);
  const context = { ...tacticalContext(random, board), random };
  const fighters = Object.entries(places).map(([id, at]) => fighterOf(id, id.startsWith("x") ? "north" : "south", { at, facing: { x: 0, z: 1 } }));
  const guards = fighters.filter(({ sideId }) => sideId === "north").map(({ id }) => id);
  const bus = new SimpleEventBus<TacticalSessionEvent>();
  const heard: TacticalSessionEvent[] = [];
  bus.subscribe((event) => heard.push(event));
  const walking = more.phase === "fighting" ? {} : { phase: "walking" as const, round: 0, unaware: guards, sighted: guards };
  const session = new TacticalSession(context, bus, tacticalOf(fighters, { battle: battleOf(fighters, { board, prize: { ...PRIZE, ...prize } }), watches: [guards], ...walking, ...more }));
  const fighter = (id: string) => findBattleFighter(session.state.battle, id) as BattleFighter;
  const until = (holds: () => boolean, look: () => void = () => undefined) => {
    for (let passed = 0; passed < LONG_ENOUGH && !holds(); passed += FRAME) {
      session.advance(FRAME);
      look();
    }
    return holds();
  };
  const send = (to: Point, ...fighterIds: string[]) => session.dispatch({ type: "send", sideId: "south", fighterIds, to });
  const carrier = () => session.state.battle.prize?.carrierId ?? null;
  const told = (type: TacticalSessionEvent["type"]) => heard.filter((event) => event.type === type);
  return { session, heard, fighter, until, send, carrier, told, arrived: (id: string) => () => fighter(id).route.length === 0 };
}

describe("what the band has come for, while they walk about freely", () => {
  it("is taken up by the first of those sent to it, from beside it, once", () => {
    const { until, send, carrier, fighter, told } = battle({ a: cell(10, 4), b: cell(12, 4), x: FAR });
    send(HERE, "a", "b");
    expect(carrier()).toBeNull();
    expect(until(() => carrier() !== null)).toBe(true);
    const taker = carrier() as string;
    expect(apart(fighter(taker).at, HERE)).toBeGreaterThan(CLEAR);
    until(() => fighter("a").route.length + fighter("b").route.length === 0);
    expect(told("prizeTaken")).toEqual([{ type: "prizeTaken", fighterId: taker }]);
  });

  it("is left alone by whoever is only on their way past it, who goes round it", () => {
    const { until, send, carrier, fighter, arrived } = battle({ a: cell(10, 6), x: FAR });
    let nearest = Infinity;
    send(BEYOND, "a");
    expect(until(arrived("a"), () => {
      nearest = Math.min(nearest, apart(fighter("a").at, HERE));
    })).toBe(true);
    expect(fighter("a").at).toEqual(BEYOND);
    expect(nearest).toBeGreaterThan(CLEAR);
    expect(carrier()).toBeNull();
  });

  it("slows down whoever has it", () => {
    const secondsWith = (carrierId: string | null) => {
      const { send, until, arrived } = battle({ a: cell(4, 6), x: FAR }, {}, { carrierId });
      let seconds = 0;
      send(cell(14, 6), "a");
      until(arrived("a"), () => {
        seconds += FRAME;
      });
      return seconds;
    };
    expect(secondsWith("a")).toBeGreaterThan(secondsWith(null) * 1.2);
  });

  it("wins the battle once whoever has it is out with it, also in a crowd, with guards left who know of nothing", () => {
    const { session, until, send, fighter, arrived, told } = battle({ a: cell(10, 6), b: cell(12, 6), c: cell(8, 6), x: FAR }, {}, { carrierId: "a", wayOut: [OUT] });
    send(cell(14, 1), "b");
    until(arrived("b"));
    expect(session.state.phase).toBe("walking");
    // The others are nearer to it, but it is for whoever has the prize.
    send(OUT, "b", "c", "a");
    expect(until(() => session.state.phase === "over")).toBe(true);
    expect(fighter("a").at).toEqual(OUT);
    expect(session.state.battle.winner).toBe("south");
    expect(session.state.battle.prize?.carriedOut).toBe(true);
    expect(told("prizeCarriedOut")).toEqual([{ type: "prizeCarriedOut", fighterId: "a" }]);
    expect(told("battleWon")).toHaveLength(1);
  });
});

describe("what the band has come for, with nobody left to keep it from them", () => {
  it("is still taken up by whoever comes to it, but carrying it out ends nothing, nor is anybody told to: the field is theirs until they finish", () => {
    const { session, until, send, carrier, arrived, fighter, told } = battle({ a: cell(10, 6), x: FAR });
    const { state } = session;
    session["current"] = { ...state, battle: { ...state.battle, fighters: state.battle.fighters.map((one) => (one.id === "x" ? { ...one, activity: "down", woundsLeft: 0 } : one)) } };
    expect(goalSign(state, "south")).not.toBeNull();
    expect(goalSign(session.state, "south")).toBeNull();
    send(HERE, "a");
    expect(until(() => carrier() === "a")).toBe(true);
    send(OUT, "a");
    expect(until(arrived("a"))).toBe(true);
    until(() => false);
    expect(fighter("a").at).toEqual(OUT);
    expect([goalSign(session.state, "south"), wayOutFor(session.state, "south")]).toEqual([null, []]);
    expect([session.state.phase, told("prizeCarriedOut"), told("battleWon")]).toEqual(["walking", [], []]);
    session.dispatch({ type: "finish", sideId: "south" });
    expect(session.state.battle.winner).toBe("south");
  });
});

describe("what the band has come for, in a fight", () => {
  const fighting = (places: Readonly<Record<string, Point>>, more: Partial<TacticalState> = {}, prize: Partial<Prize> = {}) => battle(places, { phase: "fighting", round: 1, ...more }, prize);

  it("is taken up by whoever walks onto it, but never by an enemy, who has to go round it", () => {
    const { session, until, carrier } = fighting({ a: cell(10, 7), x: cell(10, 14) });
    session.dispatch({ type: "activate", sideId: "south", fighterId: "a" });
    session.dispatch({ type: "walk", sideId: "south", fighterId: "a", to: HERE });
    expect(until(() => carrier() === "a")).toBe(true);
    const other = fighting({ a: FAR, x: cell(10, 12) }, { sideToAct: "north" });
    other.session.dispatch({ type: "activate", sideId: "north", fighterId: "x" });
    expect(other.session.dispatch({ type: "walk", sideId: "north", fighterId: "x", to: HERE }).ok).toBe(false);
  });

  it("falls beside whoever has it as they fall, and lies there for another to take up", () => {
    const { session, until, carrier, fighter, told } = fighting({ a: cell(10, 6), b: cell(10, 3), x: space.neighbours(cell(10, 6)).at(-1) as Point }, { sideToAct: "north", arms: { x: [MIGHTY] } }, { carrierId: "a" });
    session.dispatch({ type: "activate", sideId: "north", fighterId: "x" });
    session.dispatch({ type: "strike", sideId: "north", fighterId: "x", targetId: "a" });
    expect(until(() => fighter("a").activity === "down" && !session.busy)).toBe(true);
    expect(carrier()).toBeNull();
    const lies = session.state.battle.prize?.at as Point;
    expect(space.distance(lies, fighter("a").at)).toBe(1);
    expect(told("prizeDropped")).toEqual([{ type: "prizeDropped", fighterId: "a", at: lies }]);
    session.dispatch({ type: "activate", sideId: "south", fighterId: "b" });
    session.dispatch({ type: "walk", sideId: "south", fighterId: "b", to: lies });
    expect(until(() => carrier() === "b")).toBe(true);
  });

  it("leaves whoever has it fewer steps, and wins the battle as they reach the way out, whoever is after them", () => {
    const { session, until } = fighting({ a: cell(10, 3), b: FAR, x: cell(14, 8) }, {}, { carrierId: "a" });
    const { tactics } = session.context;
    const { battle: now } = session.state;
    expect(tactics.steps(now.fighters[0] as BattleFighter, now)).toBeLessThan(tactics.steps(now.fighters[1] as BattleFighter, now));
    session.dispatch({ type: "activate", sideId: "south", fighterId: "a" });
    session.dispatch({ type: "walk", sideId: "south", fighterId: "a", to: OUT });
    expect(until(() => session.state.phase === "over")).toBe(true);
    expect(session.state.battle.winner).toBe("south");
  });

  it("brings the enemy's fighters upon whoever has it, before anybody nearer or weaker", () => {
    const [beside, across] = [space.neighbours(cell(10, 10))[0] as Point, space.neighbours(cell(10, 10)).at(-1) as Point];
    const { session } = fighting({ a: beside, b: across, x: cell(10, 10) }, { sideToAct: "north", arms: { x: [MIGHTY] } }, { carrierId: "b" });
    session.dispatch({ type: "activate", sideId: "north", fighterId: "x" });
    expect(new TacticalAi().decide(session.state, "north", session.context)).toMatchObject({ type: "strike", targetId: "b" });
    const chase = fighting({ a: cell(10, 8), b: cell(6, 10), x: cell(10, 12) }, { sideToAct: "north", arms: { x: [MIGHTY] } }, { carrierId: "b" });
    chase.session.dispatch({ type: "activate", sideId: "north", fighterId: "x" });
    const order = new TacticalAi().decide(chase.session.state, "north", chase.session.context);
    expect(order?.type === "walk" && apart(order.to, cell(6, 10))).toBeLessThan(apart(cell(10, 12), cell(6, 10)));
  });
});
