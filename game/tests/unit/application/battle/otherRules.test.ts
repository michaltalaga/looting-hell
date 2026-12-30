import { describe, expect, it } from "vitest";
import { OrdersAhead } from "../../../../src/application/battle/tactics/ordersAhead";
import type { TacticalContext } from "../../../../src/application/battle/tactics/tacticalCommands";
import { tacticalModel } from "../../../../src/application/battle/tactics/tacticalModel";
import type { BattleFighter } from "../../../../src/domain/battle/battleState";
import type { Goal } from "../../../../src/domain/battle/ports/goal";
import type { StrikeSituation, TacticalKnowledge } from "../../../../src/domain/battle/ports/tacticalRules";
import type { TurnAllowance } from "../../../../src/domain/battle/ports/turnAllowance";
import type { TurnOrder } from "../../../../src/domain/battle/ports/turnOrder";
import type { WalkStop } from "../../../../src/domain/battle/ports/walkStop";
import type { TacticalSessionEvent } from "../../../../src/domain/battle/tacticalEvents";
import type { TacticalState } from "../../../../src/domain/battle/tacticalState";
import { isInFight } from "../../../../src/domain/battle/tacticalState";
import type { Weapon } from "../../../../src/domain/battle/weapon";
import { StandardTacticalRules } from "../../../../src/rules/battle/tactics/standardTacticalRules";
import { TacticalAi } from "../../../../src/rules/battle/tactics/tacticalAi";
import { atWhatTheyTakeUp } from "../../../../src/rules/battle/tactics/walkStops";
import { LOOTING_HELL } from "../../../../src/themes/lootingHell/lootingHellTheme";
import { boardOf, GOALS, obstacleOn, weaponOf } from "../../support/battleFixtures";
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
  stepsLeft: ({ did }, { steps }) => (did.length < 2 ? steps : 0),
  effortLeft: ({ did }, { points }) => ({ points, blows: did.length < 2 ? 1 : 0 }),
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

/** Whoever comes into a bog, everything north of here, sinks in and gets no further that turn. */
const BOG = 12;
const INTO_THE_BOG: WalkStop = ({ walker }) => (cell) => cell.z > BOG && walker.at.z <= BOG;

/** Nobody shoots at whoever stands next to them, and whoever throws over a wall needs to see nobody. */
class OtherReach extends StandardTacticalRules {
  override reaching(weapons: readonly Weapon[], { attacker, defender, space }: Omit<StrikeSituation, "weapon">): readonly Weapon[] {
    const distance = space.distance(attacker.at, defender.at);
    return weapons.filter((weapon) => (this.range(weapon) > 1 ? distance > 1 && distance <= this.range(weapon) : distance <= 1));
  }
}

/** Where the fighter `a` may walk to by the game's own rules, as their turn begins. */
function battleOnFootWalks(places: Parameters<typeof battleOnFoot>[0]) {
  const { session } = battleOnFoot(places, { board: FIELD }, { phase: "fighting", activation: { fighterId: "a", did: [] } });
  return new OrdersAhead({ session, sideId: "south", seen: () => new Set(["x1"]) }).moves?.walks ?? [];
}

/** What the south's player is shown of a battle. */
const shownTo = (state: TacticalState, context: TacticalContext) => tacticalModel({ state, context, sideId: "south", seen: new Set(), picked: new Set(), paused: false, busy: false, turnLeft: "4 of 4 action points", kinds: LOOTING_HELL.warbandTypes, notice: null, news: null });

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
    const steps = session.context.tactics.means(session.state.battle.fighters[0] as BattleFighter, session.state.battle).steps;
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
    const { session: { state, context } } = battleOnFoot({ a: { x: 10, z: 10 }, x1: { x: 10, z: 34 } }, { board: FIELD }, { phase: "fighting" }, { goals: [FIRST_BLOOD, ...GOALS] });
    const model = (of: TacticalState) => shownTo(of, context);
    expect(JSON.stringify(model(state))).toContain("Draw the first blood");
    expect(JSON.stringify(model({ ...state, phase: "over", battle: { ...state.battle, winner: "south" } }))).toContain("The first blood was yours.");
  });

  it("ends a walk where other rules say, for the walker alone to see, and not beside an enemy where none says so", () => {
    const places = { a: { x: 10, z: 10 }, x1: { x: 12, z: 11.5 } };
    const furthest = (stops: readonly WalkStop[]) => {
      const { session } = battleOnFoot(places, { board: FIELD }, { phase: "fighting", activation: { fighterId: "a", did: [] } }, { stops });
      const { walks } = new OrdersAhead({ session, sideId: "south", seen: () => new Set(["x1"]) }).moves ?? { walks: [] };
      return { north: Math.max(...walks.map(({ z }) => z)), all: walks.length };
    };
    const free = furthest([atWhatTheyTakeUp]);
    const bogged = furthest([atWhatTheyTakeUp, INTO_THE_BOG]);
    expect(free.north).toBeGreaterThan(BOG + 2);
    expect(bogged.north).toBeGreaterThan(BOG);
    expect(bogged.north).toBeLessThan(BOG + 2);
    // By the game's own rules whoever comes beside the enemy gets no further.
    expect(free.all).toBeGreaterThan(new Set(battleOnFootWalks(places)).size);
  });

  it("strikes with whichever weapon other rules say reaches: over a wall, but not at arm's length", () => {
    const wall = obstacleOn({ x0: 0, z0: 14, x1: 24, z1: 14.6 });
    const reached = (z: number, rules: Partial<TacticalKnowledge>) => {
      const board = { ...FIELD, obstacles: z > 14 ? [wall] : [] };
      const { session } = battleOnFoot({ a: { x: 10, z: 10 }, x1: { x: 10, z } }, { board }, { phase: "fighting", arms: { a: [weaponOf("bow", { reach: 12, damage: [1, 2] })] } }, rules);
      session.dispatch({ type: "activate", sideId: "south", fighterId: "a" });
      return session.dispatch({ type: "strike", sideId: "south", fighterId: "a", targetId: "x1" }).ok;
    };
    const tactics = new OtherReach();
    expect([reached(18, {}), reached(11, {})]).toEqual([false, true]);
    expect([reached(18, { tactics }), reached(11, { tactics })]).toEqual([true, false]);
  });

  it("lights the player's buttons and cards by the same rules as their orders go by", () => {
    const painting = { id: "p", lootId: "painting", name: "a painting", amount: 1, worth: 60, bulk: "hands", propId: "painting", at: { x: 10, z: 10 }, carrierId: "a" } as const;
    const plunder = { sideId: "south", wayOut: [], finds: [painting] };
    const HOLDS_ON: TurnAllowance = { ...TWO_ACTIONS, forbids: (deed) => (deed === "putDown" ? { code: "nothingLeft" } : null) };
    const shown = (rules: Partial<TacticalKnowledge>) => {
      const { session } = battleOnFoot({ a: { x: 10, z: 10 }, b: { x: 14, z: 10 }, x1: { x: 10, z: 34 } }, { board: FIELD, plunder }, { phase: "fighting", spent: ["b"], activation: { fighterId: "a", did: [] } }, rules);
      const { actions, fighters } = shownTo(session.state, session.context);
      const putDown = session.dispatch({ type: "putDown", sideId: "south", fighterId: "a" });
      const button = actions.find(({ intent }) => intent.type === "putDown");
      expect(button?.enabled).toBe(putDown.ok);
      return { putsDown: button?.enabled, mayActAgain: fighters.find(({ id }) => id === "b")?.intent !== null };
    };
    expect(shown({})).toEqual({ putsDown: true, mayActAgain: false });
    // Nobody lets go of what they have, and everybody acts as often as they like.
    expect(shown({ allowance: HOLDS_ON, turns: { ...WHOLE_SIDES, isYetToAct: isInFight } })).toEqual({ putsDown: false, mayActAgain: true });
  });
});
