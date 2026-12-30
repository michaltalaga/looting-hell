import { describe, expect, it } from "vitest";
import { goalSigns, wayOutFor } from "../../../../src/application/battle/tactics/goalSign";
import type { BattleFighter } from "../../../../src/domain/battle/battleState";
import type { Find, Plunder } from "../../../../src/domain/battle/plunder";
import { findsHome } from "../../../../src/domain/battle/plunder";
import type { Point } from "../../../../src/domain/battle/point";
import type { Prize } from "../../../../src/domain/battle/prize";
import type { TacticalState } from "../../../../src/domain/battle/tacticalState";
import { HexSpace } from "../../../../src/rules/battle/hexSpace";
import { TacticalAi } from "../../../../src/rules/battle/tactics/tacticalAi";
import { boardOf, GOALS, SURE_HANDS, weaponOf } from "../../support/battleFixtures";
import { battleOnFoot, LOOK } from "../../support/battleOnFoot";

/** Nobody's middle comes nearer than this to where the prize lies, in metres, but whoever takes it up. */
const CLEAR = 0.55;
const board = boardOf();
const space = new HexSpace(board);
const cell = (x: number, z: number) => space.cellAt({ x, z }) as Point;
const [HERE, BEYOND, FAR, OUT] = [cell(10, 10), cell(10, 14), cell(3, 18), cell(10, 1)];
const PRIZE: Prize = { propId: "strongbox", name: "the strongbox", sideId: "south", at: HERE, carrierId: null, wayOut: [OUT, cell(8, 1)] };
const NOBODY: ReadonlySet<string> = new Set();
const MIGHTY = weaponOf("maul", { damage: [9, 9] });
const painting = (carrierId: string): Find => ({ id: `of-${carrierId}`, lootId: "painting", amount: 1, name: "the painting", propId: "painting", bulk: "hands", worth: 120, at: FAR, carrierId, isKnown: true });
const apart = (one: Point, other: Point) => Math.hypot(one.x - other.x, one.z - other.z);

/** A battle for the prize between these. */
function battle(places: Readonly<Record<string, Point>>, more: Partial<TacticalState> = {}, prize: Partial<Prize> = {}, plunder?: Plunder) {
  const field = battleOnFoot(places, { board, prize: { ...PRIZE, ...prize }, ...(plunder ? { plunder } : {}) }, more, SURE_HANDS);
  return { ...field, carrier: () => field.session.state.battle.prize?.carrierId ?? null };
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

  it("is pointed to where it rests, though it is taken up from beside that, and rests nowhere once somebody has it", () => {
    const bed = { propId: "bed", at: { x: HERE.x + 1.5, z: HERE.z }, turn: 90 };
    const { session, until, send, carrier } = battle({ a: cell(10, 4), x: FAR }, {}, { on: bed });
    expect(goalSigns(session.state, "south", NOBODY, GOALS)).toMatchObject([{ at: bed.at, on: { type: "pointAtCell", at: HERE } }]);
    send(HERE, "a");
    expect(until(() => carrier() === "a")).toBe(true);
    expect(session.state.battle.prize?.on).toBeUndefined();
  });

  it("slows down whoever has it", () => {
    const secondsWith = (carrierId: string | null) => {
      const { send, until, arrived } = battle({ a: cell(4, 6), x: FAR }, {}, { carrierId });
      let seconds = 0;
      send(cell(14, 6), "a");
      until(arrived("a"), () => {
        seconds += LOOK;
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

  it("is pointed to before the way out, which is shown as well once somebody carries anything there, and after it is taken only that", () => {
    const signs = (prize: Partial<Prize>, finds: readonly Find[]) => goalSigns(battle({ a: cell(10, 6), x: FAR }, {}, prize, { sideId: "south", wayOut: [OUT], finds }).session.state, "south", NOBODY, GOALS).map(({ at }) => at);
    expect(signs({}, [])).toEqual([HERE]);
    expect(signs({}, [painting("a")])).toEqual([HERE, OUT]);
    expect(signs({ carrierId: "a", wayOut: [OUT] }, [])).toEqual([OUT]);
  });

  it("is got away with together with all that others carry out behind it, each of them on the way out and not beside it", () => {
    const wayOut = space.cells.filter(({ z }) => Math.abs(z - OUT.z) < 0.1);
    const to = wayOut[Math.floor(wayOut.length / 2)] as Point;
    const { session, until, send, fighter } = battle({ near: cell(10, 6), free: cell(12, 6), prize: cell(8, 6), late: cell(14, 14), x: FAR }, {}, { carrierId: "prize", wayOut }, { sideId: "south", wayOut, finds: [painting("near"), painting("late")] });
    send(to, "near", "free", "prize", "late");
    expect(until(() => session.state.phase === "over")).toBe(true);
    expect(fighter("prize").at).toEqual(to);
    expect(findsHome(session.state.battle).map(({ id }) => id)).toEqual(["of-near", "of-late"]);
  });
});

describe("what the band has come for, with nobody left to keep it from them", () => {
  it("is still taken up by whoever comes to it, and pointed to until then, but carrying it out ends nothing, nor is anybody told to: the field is theirs until they finish", () => {
    const { session, until, send, carrier, arrived, fighter, told, fell } = battle({ a: cell(10, 6), x: FAR });
    fell("x");
    expect(goalSigns(session.state, "south", NOBODY, GOALS)).toMatchObject([{ at: HERE }]);
    send(HERE, "a");
    expect(until(() => carrier() === "a")).toBe(true);
    send(OUT, "a");
    expect(until(arrived("a"))).toBe(true);
    until(() => false);
    expect(fighter("a").at).toEqual(OUT);
    expect([goalSigns(session.state, "south", NOBODY, GOALS), wayOutFor(session.state, "south", GOALS)]).toEqual([[], []]);
    expect([session.state.phase, told("prizeCarriedOut"), told("battleWon")]).toEqual(["walking", [], []]);
    session.dispatch({ type: "finish", sideId: "south" });
    expect(session.state.battle.winner).toBe("south");
    expect(session.state.battle.prize?.isHome).toBe(true);
  });

  it("stays there where they finish without it", () => {
    const { session } = battle({ a: cell(10, 6) });
    session.dispatch({ type: "finish", sideId: "south" });
    expect([session.state.battle.winner, session.state.battle.prize?.isHome ?? false]).toEqual(["south", false]);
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
    session.dispatch({ type: "endActivation", sideId: "north" });
    session.dispatch({ type: "activate", sideId: "south", fighterId: "b" });
    session.dispatch({ type: "walk", sideId: "south", fighterId: "b", to: lies });
    expect(until(() => carrier() === "b")).toBe(true);
  });

  it("leaves whoever has it fewer steps, and wins the battle as they reach the way out, whoever is after them", () => {
    const { session, until } = fighting({ a: cell(10, 3), b: FAR, x: cell(14, 8) }, {}, { carrierId: "a" });
    const { tactics } = session.context;
    const { battle: now } = session.state;
    expect(tactics.means(now.fighters[0] as BattleFighter, now).steps).toBeLessThan(tactics.means(now.fighters[1] as BattleFighter, now).steps);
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
