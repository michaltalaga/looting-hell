import { describe, expect, it } from "vitest";
import { OrdersAhead } from "../../../../src/application/battle/tactics/ordersAhead";
import { tacticalModel } from "../../../../src/application/battle/tactics/tacticalModel";
import type { BattleFighter } from "../../../../src/domain/battle/battleState";
import type { Goal } from "../../../../src/domain/battle/ports/goal";
import type { TacticalKnowledge } from "../../../../src/domain/battle/ports/tacticalRules";
import type { TurnAllowance } from "../../../../src/domain/battle/ports/turnAllowance";
import type { TurnOrder } from "../../../../src/domain/battle/ports/turnOrder";
import type { TacticalSessionEvent } from "../../../../src/domain/battle/tacticalEvents";
import type { TacticalState } from "../../../../src/domain/battle/tacticalState";
import { isInFight } from "../../../../src/domain/battle/tacticalState";
import { TacticalAi } from "../../../../src/rules/battle/tactics/tacticalAi";
import { LOOTING_HELL } from "../../../../src/themes/lootingHell/lootingHellTheme";
import { boardOf, GOALS } from "../../support/battleFixtures";
import { battleOnFoot } from "../../support/battleOnFoot";

const FIELD = boardOf({ width: 24, depth: 36 });

/** A fight by the game's rules, but for these, that the computer plays for both sides until something is so. */
function foughtBy(rules: Partial<TacticalKnowledge>, places: Parameters<typeof battleOnFoot>[0], until: (state: TacticalState) => boolean) {
  const { session, heard, ...battle } = battleOnFoot(places, { board: FIELD }, { phase: "fighting" }, rules);
  const computer = new TacticalAi();
  const isOver = battle.until(() => until(session.state), () => {
    if (session.busy || session.state.phase !== "fighting") return;
    const command = computer.decide(session.state, session.state.sideToAct, session.context);
    if (command) session.dispatch(command);
  });
  return { session, heard, isOver };
}

/** All of a side act, one after the other, before anybody of the next does. */
const WHOLE_SIDES: TurnOrder = {
  opener: () => "south",
  after: (state, fighterId) => {
    const other = state.sideToAct === "south" ? "north" : "south";
    const ready = state.battle.fighters.filter((fighter) => fighter.id !== fighterId && WHOLE_SIDES.isYetToAct(state, fighter));
    const next = [state.sideToAct, other].find((sideId) => ready.some((fighter) => fighter.sideId === sideId));
    return next === undefined ? { sideId: state.opener, opensRound: true } : { sideId: next, opensRound: false };
  },
  isYetToAct: (state, fighter: BattleFighter) => isInFight(state, fighter) && !state.spent.includes(fighter.id),
  goesAlongside: () => false,
};

/** Each walk is one of two things to do in a turn, as far as one goes in it, and so is each strike. */
const TWO_ACTIONS: TurnAllowance = {
  forbids: (_, { did }) => (did.length < 2 ? null : { code: "nothingLeft" }),
  stepsLeft: ({ did }, steps) => (did.length < 2 ? steps : 0),
  hasBegun: ({ did }) => did.length > 0,
};

/** First blood wins the battle at once, for whoever drew it. */
const FIRST_BLOOD: Goal = {
  reached: ({ battle }) => {
    const hurt = battle.fighters.find(({ woundsLeft, wounds }) => woundsLeft < wounds);
    return hurt ? { sideId: hurt.sideId === "south" ? "north" : "south", events: [] } : null;
  },
  task: () => "draw the first blood",
  victory: () => "The first blood was yours.",
};

/** What was done in each turn of a fight, in order. */
function turnsOf(heard: readonly TacticalSessionEvent[]): readonly string[] {
  const turns: string[][] = [];
  for (const { type } of heard) {
    if (type === "activated") turns.push([]);
    else if (type === "walked" || type === "swung") turns.at(-1)?.push(type);
  }
  return turns.map((did) => did.join(" "));
}

describe("a battle by other rules than the game's", () => {
  it("goes by another order of turns", () => {
    const places = { a: { x: 8, z: 2 }, b: { x: 14, z: 2 }, x1: { x: 8, z: 34 }, x2: { x: 14, z: 34 } };
    const { heard, isOver } = foughtBy({ turns: WHOLE_SIDES }, places, ({ round }) => round > 2);
    expect(isOver).toBe(true);
    const sides = heard.flatMap((event) => (event.type === "activated" ? [event.fighterId.startsWith("x") ? "north" : "south"] : []));
    expect(sides.slice(0, 8)).toEqual(["south", "south", "north", "north", "south", "south", "north", "north"]);
    expect(heard.some(({ type }) => type === "tacticalRefused")).toBe(false);
  });

  it("allows other things in a turn, such as two strikes, or two walks", () => {
    const line = (z: number, side: string) => Object.fromEntries(Array.from({ length: 6 }, (_, at) => [`${side}${at}`, { x: 6 + at * 2, z }]));
    const { session, heard, isOver } = foughtBy({ allowance: TWO_ACTIONS }, { ...line(12, "a"), ...line(18, "x") }, ({ phase }) => phase !== "fighting");
    expect(isOver).toBe(true);
    const turns = new Set(turnsOf(heard));
    expect(turns).toContain("walked swung");
    expect(turns).toContain("swung swung");
    expect([...turns].filter((did) => did.split(" ").length > 2)).toEqual([]);
    expect(heard.some(({ type }) => type === "tacticalRefused")).toBe(false);
    expect(session.state.activation).toBeNull();
  });

  it("offers a player what is still allowed after a strike has landed, and what isn't any more", () => {
    const { session, until } = battleOnFoot({ a: { x: 10, z: 10 }, x1: { x: 10, z: 34 } }, { board: FIELD }, { phase: "fighting" }, { allowance: TWO_ACTIONS });
    const walk = (z: number) => session.dispatch({ type: "walk", sideId: "south", fighterId: "a", to: session.context.space.cellAt({ x: 10, z }) ?? { x: 10, z } });
    session.dispatch({ type: "activate", sideId: "south", fighterId: "a" });
    expect(walk(12).ok).toBe(true);
    until(() => !session.busy);
    const orders = new OrdersAhead({ session, sideId: "south", seen: () => new Set() });
    // As far again as in a first walk, though they have come some way already.
    const steps = session.context.tactics.steps(session.state.battle.fighters[0] as BattleFighter, session.state.battle);
    expect(Math.max(...(orders.moves?.walks ?? []).map((to) => session.context.space.distance(to, orders.acting?.at ?? to)))).toBe(steps);
    expect(walk(14).ok).toBe(true);
    expect(orders.moves).toBeNull();
    until(() => session.state.sideToAct === "north");
    expect(session.state.spent).toEqual(["a"]);
  });

  it("is won by another goal, in the same moment as the blow that reaches it, with everybody still standing", () => {
    const { session, heard, isOver } = foughtBy({ goals: [FIRST_BLOOD, ...GOALS] }, { a: { x: 8, z: 12 }, b: { x: 14, z: 12 }, x1: { x: 8, z: 18 }, x2: { x: 14, z: 18 } }, ({ phase }) => phase === "over");
    expect(isOver).toBe(true);
    const { battle: { fighters, winner } } = session.state;
    expect(fighters.filter(({ woundsLeft, wounds }) => woundsLeft < wounds)).toHaveLength(1);
    expect(fighters.find(({ sideId }) => sideId === winner)).toBeDefined();
    expect(fighters.filter(({ sideId, woundsLeft, wounds }) => sideId === winner && woundsLeft < wounds)).toEqual([]);
    expect(heard.at(-1)?.type).toBe("battleWon");
  });

  it("tells the player what there is to do for another goal, and how it was won", () => {
    const { session } = battleOnFoot({ a: { x: 10, z: 10 }, x1: { x: 10, z: 34 } }, { board: FIELD }, { phase: "fighting" }, { goals: [FIRST_BLOOD, ...GOALS] });
    const { state, context: { goals } } = session;
    const model = (of: TacticalState) => tacticalModel({ state: of, sideId: "south", seen: new Set(), picked: new Set(), paused: false, busy: false, walkLeft: "4 steps", goals, kinds: LOOTING_HELL.warbandTypes, notice: null, news: null });
    expect(JSON.stringify(model(state))).toContain("Draw the first blood");
    expect(JSON.stringify(model({ ...state, phase: "over", battle: { ...state.battle, winner: "south" } }))).toContain("The first blood was yours.");
  });
});
