import { describe, expect, it } from "vitest";
import type { TacticalContext, TacticalOutcome } from "../../../../src/application/battle/tactics/tacticalCommands";
import { handleTacticalCommand } from "../../../../src/application/battle/tactics/tacticalCommands";
import { TacticalSession } from "../../../../src/application/battle/tactics/tacticalSession";
import type { Board } from "../../../../src/domain/battle/board";
import { battleAfter } from "../../../../src/domain/battle/applyTacticalEvent";
import type { BattleFighter } from "../../../../src/domain/battle/battleState";
import { findBattleFighter } from "../../../../src/domain/battle/battleState";
import type { Point } from "../../../../src/domain/battle/point";
import { seenBy } from "../../../../src/domain/battle/sight";
import type { TacticalFact, TacticalSessionEvent } from "../../../../src/domain/battle/tacticalEvents";
import type { TacticalState } from "../../../../src/domain/battle/tacticalState";
import { SimpleEventBus } from "../../../../src/infrastructure/events/simpleEventBus";
import { SeededRandom } from "../../../../src/infrastructure/random/seededRandom";
import { boardOf, fighterOf, obstacleOn, tacticalContext, tacticalOf, weaponOf } from "../../support/battleFixtures";

const FRAME = 0.05;
/** Longer than any walk over these boards takes, in seconds. */
const LONG_ENOUGH = 60;
const NORTH: Point = { x: 0, z: 1 };
const SOUTH: Point = { x: 0, z: -1 };
/** Wounds no blow of these tests takes all of. */
const STURDY = { wounds: 200, woundsLeft: 200 };

/** A wall right across the board but for a gap at its west end. */
const WALLED = boardOf({ obstacles: [obstacleOn({ x0: 3, z0: 9, x1: 20, z1: 10 })] });

const typesOf = (events: readonly { readonly type: string }[]) => events.map(({ type }) => type);
const refusal = (outcome: TacticalOutcome) => (outcome.ok ? null : outcome.refusal.code);

/** What is otherwise on a field: its board, who keeps watch with whom, how far the player's weapons reach, and the stops of the round each group walks, by the group's first. */
interface FieldMore {
  readonly board?: Board;
  readonly watches?: readonly (readonly string[])[];
  readonly range?: number;
  readonly rounds?: Readonly<Record<string, readonly (readonly [number, number])[]>>;
}

/** Those of the south walking about freely on a board, and those of the north who keep watch, each group's ids given. */
function field(own: readonly (readonly [string, number, number])[], guards: readonly (readonly [string, number, number, Point?])[], { board = boardOf(), watches = [guards.map(([id]) => id)], range = 1, rounds = {} }: FieldMore = {}) {
  const random = new SeededRandom(4);
  const context = { ...tacticalContext(random, board), random };
  const cell = (x: number, z: number) => context.space.cellAt({ x, z }) as Point;
  const fighters = [
    ...own.map(([id, x, z]) => fighterOf(id, "south", { at: cell(x, z), facing: NORTH, ...STURDY })),
    ...guards.map(([id, x, z, facing = SOUTH]) => fighterOf(id, "north", { at: cell(x, z), facing, ...STURDY })),
  ];
  const patrols = watches.flatMap((who) => (rounds[who[0] ?? ""] ? [{ who, stops: rounds[who[0] ?? ""]!.map(([x, z]) => cell(x, z)) }] : []));
  const arms = Object.fromEntries(own.map(([id]) => [id, [weaponOf("Cleaver", range, 3, 4, 2, 4)]]));
  const state = tacticalOf(fighters, { battle: { ...tacticalOf(fighters).battle, board }, phase: "walking", round: 0, watches, patrols, unaware: guards.map(([id]) => id), arms });
  const bus = new SimpleEventBus<TacticalSessionEvent>();
  const heard: TacticalSessionEvent[] = [];
  bus.subscribe((event) => heard.push(event));
  const session = new TacticalSession(context, bus, state);
  const fighter = (id: string) => findBattleFighter(session.state.battle, id) as BattleFighter;
  /** Lets time pass until this holds; whether it came to that. */
  const until = (holds: () => boolean) => {
    for (let passed = 0; passed < LONG_ENOUGH && !holds(); passed += FRAME) session.advance(FRAME);
    return holds();
  };
  return { session, context, heard, cell, fighter, until, attempt: (command: Parameters<typeof handleTacticalCommand>[1]) => handleTacticalCommand(session.state, command, context) };
}

/** Walks these on to a spot, past every stop at the sight of somebody, until the fight has begun. */
function walkIntoTheFight({ session, until }: Pick<ReturnType<typeof field>, "session" | "until">, fighterIds: readonly string[], to: Point): void {
  const stands = () => fighterIds.every((id) => findBattleFighter(session.state.battle, id)?.route.length === 0);
  while (session.state.phase === "walking") {
    if (!session.dispatch({ type: "send", sideId: "south", fighterIds, to }).ok || !until(() => session.state.phase === "fighting" || stands())) return;
  }
}

/** Nobody stands on another's cell, and everybody on one. */
function expectCellsOfTheirOwn({ battle }: TacticalState, { space }: TacticalContext): void {
  const cells = battle.fighters.map(({ at, route }) => space.cellAt(route.at(-1) ?? at));
  expect(new Set(cells.map((at) => `${at?.x},${at?.z}`)).size).toBe(battle.fighters.length);
  for (const { at, route } of battle.fighters) expect(space.isOpen(route.at(-1) ?? at)).toBe(true);
}

describe("walking about freely", () => {
  it("sends all those named to a spot at once, each to a cell of their own, and nobody else", () => {
    const { session, context, cell, fighter, until } = field([["a", 6, 2], ["b", 8, 2], ["c", 10, 2]], [["x", 10, 19]]);
    const to = cell(8, 8);
    session.dispatch({ type: "send", sideId: "south", fighterIds: ["a", "b"], to });
    expect(fighter("c").route).toEqual([]);
    expect(until(() => session.state.battle.fighters.every(({ route }) => route.length === 0))).toBe(true);
    expect(session.state.phase).toBe("walking");
    for (const id of ["a", "b"]) expect(context.space.distance(fighter(id).at, to)).toBeLessThanOrEqual(1);
    expect(fighter("c").at).toEqual(cell(10, 2));
    expectCellsOfTheirOwn(session.state, context);
  });

  it("goes on from where they are when they are sent elsewhere meanwhile, and the battle's course knows how far they had come", () => {
    const { session, heard, cell, fighter, until } = field([["a", 6, 2]], [["x", 18, 19]]);
    session.dispatch({ type: "send", sideId: "south", fighterIds: ["a"], to: cell(6, 12) });
    session.advance(2);
    const { at } = fighter("a");
    expect(at.z).toBeGreaterThan(3);
    session.dispatch({ type: "send", sideId: "south", fighterIds: ["a"], to: cell(2, 6) });
    expect(fighter("a").at).toEqual(at);
    expect(typesOf(heard)).toEqual(["sent", "cameThisFar", "sent"]);
    const midway = battleAfter(session.steps, session.steps.length - 1);
    expect(findBattleFighter(midway.battle, "a")?.at).toEqual(at);
    until(() => fighter("a").route.length === 0);
    expect(fighter("a").at).toEqual(cell(2, 6));
  });

  it("refuses to send an enemy, one who is down, one nobody knows or nobody at all, or anybody while they fight", () => {
    const { session, cell, attempt, context } = field([["a", 6, 2], ["b", 8, 2]], [["x", 10, 19]]);
    const to = cell(6, 6);
    expect(refusal(attempt({ type: "send", sideId: "south", fighterIds: ["x"], to }))).toBe("notYourFighter");
    expect(refusal(attempt({ type: "send", sideId: "south", fighterIds: ["ghost"], to }))).toBe("unknownFighter");
    expect(refusal(attempt({ type: "send", sideId: "south", fighterIds: [], to }))).toBe("nobodySent");
    expect(refusal(attempt({ type: "send", sideId: "north", fighterIds: ["a"], to }))).toBe("notYourFighter");
    const { state } = session;
    const send = (more: Partial<TacticalState>) => handleTacticalCommand({ ...state, ...more }, { type: "send", sideId: "south", fighterIds: ["a", "b"], to }, context);
    expect(refusal(send({ phase: "fighting" }))).toBe("wrongPhase");
    const fallen = state.battle.fighters.map((one) => (one.id === "b" ? { ...one, activity: "down" as const, woundsLeft: 0 } : one));
    expect(refusal(send({ battle: { ...state.battle, fighters: fallen } }))).toBe("fighterDown");
  });
});

describe("coming in sight of an enemy", () => {
  it("stops all who are on their way, each on a cell of their own, before anybody notices them; whoever goes on may", () => {
    const { session, context, heard, cell, until } = field([["a", 9, 1], ["b", 11, 1]], [["x", 10, 18], ["y", 12, 19]]);
    const to = cell(10, 12);
    const stands = () => session.state.battle.fighters.every(({ route }) => route.length === 0);
    session.dispatch({ type: "send", sideId: "south", fighterIds: ["a", "b"], to });
    expect(until(stands)).toBe(true);
    expect(session.state.phase).toBe("walking");
    expect(typesOf(heard)).toEqual(["sent", "cameThisFar", "sighted"]);
    expectCellsOfTheirOwn(session.state, context);
    expect(seenBy(session.state.battle, "south", context.space, context.tactics).size).toBeGreaterThan(0);
    for (const id of ["a", "b"]) expect(context.space.distance(findBattleFighter(session.state.battle, id)?.at as Point, to)).toBeGreaterThan(1);
    // Nobody of that group stops them a second time.
    session.dispatch({ type: "send", sideId: "south", fighterIds: ["a", "b"], to });
    until(stands);
    expect(typesOf(heard).filter((type) => type === "sighted")).toHaveLength(1);
    expect(battleAfter(session.steps, session.steps.length).sighted).toEqual(session.state.sighted);
  });

  it("stops them for each other group anew, and tells of one seen while nobody walks", () => {
    const { session, heard, cell, fighter, until } = field([["a", 10, 1]], [["x", 10, 11], ["z", 10, 19]], { watches: [["x"], ["z"]] });
    session.advance(FRAME);
    expect(heard).toEqual([{ type: "sighted", by: "a", whom: ["x"], ways: [] }]);
    // Past x's back, who looks the other way.
    const { state } = session;
    session["current"] = { ...state, battle: { ...state.battle, fighters: state.battle.fighters.map((one) => (one.id === "x" ? { ...one, facing: { x: 1, z: 0 } } : one)) } };
    session.dispatch({ type: "send", sideId: "south", fighterIds: ["a"], to: cell(4, 11) });
    expect(until(() => heard.some((event) => event.type === "sighted" && event.whom.includes("z")))).toBe(true);
    until(() => fighter("a").route.length === 0);
    expect(session.state.phase).toBe("walking");
    expect(fighter("a").at).not.toEqual(cell(4, 11));
  });
});

describe("guards on their rounds", () => {
  const ROUND = { x: [[4, 13], [14, 13], [9, 18]] } as const;
  const stopsAt = ({ context, fighter }: Pick<ReturnType<typeof field>, "context" | "fighter">, id: string, [x, z]: readonly [number, number]) => context.space.distance(fighter(id).at, context.space.cellAt({ x, z }) as Point) <= 1;

  it("go together from stop to stop and round again, stand a while at each, and are never a step of the battle's course", () => {
    const made = field([["a", 1, 1]], [["x", 4, 13, NORTH], ["y", 5, 13, NORTH]], { rounds: ROUND, board: WALLED });
    const { session, context, heard, fighter, until } = made;
    const walks = () => fighter("x").route.length > 0 || fighter("y").route.length > 0;
    expect(until(walks)).toBe(true);
    const { clock } = session.state.battle;
    expect(clock).toBeGreaterThan(3);
    for (const stop of [ROUND.x[1], ROUND.x[2], ROUND.x[0]]) {
      expect(until(() => !walks())).toBe(true);
      for (const id of ["x", "y"]) expect(stopsAt(made, id, stop)).toBe(true);
      expectCellsOfTheirOwn(session.state, context);
      const cameAt = session.state.battle.clock;
      expect(until(walks)).toBe(true);
      expect(session.state.battle.clock - cameAt).toBeGreaterThan(3);
    }
    expect(heard).toEqual([]);
    expect(session.steps).toHaveLength(1);
  });

  it("walk slower than the band, and look where they go", () => {
    const { fighter, session, until } = field([["a", 1, 1]], [["x", 4, 12, NORTH]], { rounds: { x: [[4, 12], [16, 12]] }, board: WALLED });
    until(() => fighter("x").route.length > 0);
    session.dispatch({ type: "send", sideId: "south", fighterIds: ["a"], to: { x: 14, z: 1 } });
    const from = { a: fighter("a").at.x, x: fighter("x").at.x };
    session.advance(2);
    expect(fighter("x").at.x - from.x).toBeGreaterThan(1);
    expect(fighter("x").at.x - from.x).toBeLessThan((fighter("a").at.x - from.a) * 0.8);
    const { x: along, z: aside } = fighter("x").facing;
    expect(along).toBeGreaterThan(Math.abs(aside) * 3);
  });

  it("notice whoever they come upon, and fight from cells of their own", () => {
    const { session, context, until } = field([["a", 14, 12]], [["x", 4, 12, NORTH], ["y", 4, 14, NORTH]], { rounds: { x: [[4, 12], [16, 12]] } });
    expect(until(() => session.state.phase === "fighting")).toBe(true);
    expect(session.state.unaware).toEqual([]);
    until(() => !session.busy);
    expectCellsOfTheirOwn(session.state, context);
    for (const { at } of session.state.battle.fighters) expect(context.space.cellAt(at)).toEqual(at);
  });

  it("are followed by whoever goes for them from behind, and struck though they walk on", () => {
    const { session, heard, fighter, until } = field([["a", 1, 10]], [["x", 6, 10, { x: 1, z: 0 }]], { rounds: { x: [[6, 10], [18, 10]] } });
    until(() => fighter("x").route.length > 0);
    const from = fighter("x").at.x;
    session.dispatch({ type: "attack", sideId: "south", fighterIds: ["a"], targetId: "x" });
    expect(until(() => session.state.phase === "fighting")).toBe(true);
    expect(fighter("x").at.x).toBeGreaterThan(from + 1);
    expect(heard).toContainEqual(expect.objectContaining({ type: "fightBegan", cause: { type: "attacked", by: "a", whom: "x" } }));
  });

  it("stand still while others fight, and go on after it", () => {
    const { session, cell, fighter, until } = field([["a", 10, 1]], [["z", 10, 11], ["x", 3, 19, NORTH]], { watches: [["z"], ["x"]], rounds: { x: [[3, 19], [15, 19]] } });
    until(() => fighter("x").route.length > 0);
    walkIntoTheFight({ session, until }, ["a"], cell(10, 9));
    until(() => !session.busy);
    const { at } = fighter("x");
    session.advance(20);
    expect(fighter("x").at).toEqual(at);
    const { state } = session;
    session["current"] = { ...state, phase: "walking", unaware: ["x"], battle: { ...state.battle, fighters: state.battle.fighters.map((one) => (one.id === "z" ? { ...one, activity: "down", woundsLeft: 0 } : one)) } };
    expect(until(() => fighter("x").route.length > 0)).toBe(true);
    expect(session.state.battle.clock - state.battle.clock).toBeGreaterThan(3);
  });
});

describe("the two sides meeting", () => {
  it("begins the fight as one who keeps watch notices somebody: all of their group know, and their side opens", () => {
    const { session, context, heard, cell, until } = field([["a", 9, 1], ["b", 11, 1]], [["x", 10, 15], ["y", 13, 16], ["z", 2, 19, NORTH]], { watches: [["x", "y"], ["z"]] });
    walkIntoTheFight({ session, until }, ["a", "b"], cell(10, 13));
    expect(session.state.phase).toBe("fighting");
    expect(typesOf(heard).slice(-4)).toEqual(["sent", "cameThisFar", "fightBegan", "roundStarted"]);
    const begun = heard.find((event): event is Extract<TacticalFact, { type: "fightBegan" }> => event.type === "fightBegan");
    expect(begun?.cause).toMatchObject({ type: "noticed", by: "x" });
    expect(session.state).toMatchObject({ round: 1, sideToAct: "north", opener: "north", unaware: ["z"] });
    expect(session.state.battle.fighters.some(({ route }) => route.length > 0)).toBe(true);
    expectCellsOfTheirOwn(session.state, context);
    until(() => !session.busy);
    expectCellsOfTheirOwn(session.state, context);
  });

  it("notices nobody behind a wall", () => {
    const { session, cell, fighter, until } = field([["a", 10, 2]], [["x", 10, 11]], { board: WALLED });
    session.dispatch({ type: "send", sideId: "south", fighterIds: ["a"], to: cell(10, 8) });
    until(() => fighter("a").route.length === 0);
    expect(session.state.phase).toBe("walking");
  });

  it("gives whoever comes up from behind a free blow, after which the enemy opens the first round", () => {
    const { session, heard, fighter, until } = field([["a", 10, 1], ["b", 8, 1]], [["x", 10, 12, NORTH], ["y", 12, 13, NORTH]]);
    session.dispatch({ type: "attack", sideId: "south", fighterIds: ["a", "b"], targetId: "x" });
    expect(until(() => heard.some(({ type }) => type === "roundStarted"))).toBe(true);
    // They saw whom they went for on the way, and went on.
    expect(typesOf(heard)).toEqual(["sent", "cameThisFar", "sighted", "cameThisFar", "fightBegan", "activated", "swung", "struck", "strikeRolled", "activationEnded", "roundStarted"]);
    expect(heard).toContainEqual(expect.objectContaining({ type: "fightBegan", cause: expect.objectContaining({ type: "attacked", whom: "x" }) }));
    // It cost nobody their turn, and everybody of the group they went for is awake.
    expect(session.state).toMatchObject({ round: 1, sideToAct: "north", spent: [], unaware: [], activation: null });
    expect(until(() => !session.busy)).toBe(true);
    expect(fighter("x").facing).not.toEqual(NORTH);
  });

  it("notices one who comes at them from the front before they can strike", () => {
    const { session, heard, until } = field([["a", 10, 1]], [["x", 10, 12]]);
    session.dispatch({ type: "attack", sideId: "south", fighterIds: ["a"], targetId: "x" });
    until(() => session.state.phase === "fighting");
    expect(heard).toContainEqual(expect.objectContaining({ type: "fightBegan", cause: { type: "noticed", by: "x", whom: "a" } }));
  });

  it("lets one with a long reach strike from where they are, if the enemy is in it", () => {
    const { session, heard, cell, fighter, until } = field([["a", 10, 1]], [["x", 10, 11]], { range: 8 });
    session.dispatch({ type: "attack", sideId: "south", fighterIds: ["a"], targetId: "x" });
    until(() => session.state.phase === "fighting");
    expect(typesOf(heard)).toContain("swung");
    expect(fighter("a").at.z).toBeLessThan(cell(10, 5).z);
  });

  it("refuses to attack a friend, one who is down or one nobody knows", () => {
    const { session, attempt, context } = field([["a", 6, 2], ["b", 8, 2]], [["x", 10, 19]]);
    const attack = (targetId: string) => ({ type: "attack", sideId: "south", fighterIds: ["a"], targetId }) as const;
    expect(refusal(attempt(attack("b")))).toBe("notAnEnemy");
    expect(refusal(attempt(attack("ghost")))).toBe("unknownFighter");
    const { battle } = session.state;
    const fallen = battle.fighters.map((one) => (one.id === "x" ? { ...one, activity: "down" as const, woundsLeft: 0 } : one));
    expect(refusal(handleTacticalCommand({ ...session.state, battle: { ...battle, fighters: fallen } }, attack("x"), context))).toBe("fighterDown");
  });
});

describe("a fight in the middle of a battle", () => {
  it("is joined by others who notice it, who then take their turns", () => {
    const { session, heard, cell, until } = field([["a", 10, 1]], [["x", 10, 11], ["z", 3, 11]], { watches: [["x"], ["z"]] });
    walkIntoTheFight({ session, until }, ["a"], cell(10, 9));
    until(() => !session.busy);
    expect(session.state.unaware).toEqual(["z"]);
    // One of the player's comes into the other group's sight.
    const { state } = session;
    session["current"] = { ...state, battle: { ...state.battle, fighters: state.battle.fighters.map((one) => (one.id === "a" ? { ...one, at: cell(3, 6) } : one)) } };
    session.advance(FRAME);
    expect(heard.at(-1)).toMatchObject({ type: "joinedFight", cause: { by: "z", whom: "a" }, aware: ["z"] });
    expect(session.state.unaware).toEqual([]);
    expect(refusal(handleTacticalCommand(session.state, { type: "activate", sideId: "north", fighterId: "z" }, session.context))).toBeNull();
  });

  it("ends as the last who knows of the band falls: it walks about freely again, and the next one begins a new round", () => {
    const { session, heard, cell, until } = field([["a", 10, 1]], [["x", 10, 11], ["z", 3, 19]], { watches: [["x"], ["z"]] });
    walkIntoTheFight({ session, until }, ["a"], cell(10, 9));
    until(() => !session.busy);
    const { state, context } = session;
    const beside = context.space.neighbours(cell(10, 11)).find(({ z }) => z < 11) as Point;
    session["current"] = { ...state, sideToAct: "south", battle: { ...state.battle, fighters: state.battle.fighters.map((one) => (one.id === "a" ? { ...one, at: beside } : one.id === "x" ? { ...one, woundsLeft: 1 } : one)) } };
    // Bare chance may have a blow miss: the enemy passes until one lands.
    for (let tries = 0; tries < 20 && session.state.phase === "fighting"; tries += 1) {
      if (session.state.sideToAct === "south") {
        session.dispatch({ type: "activate", sideId: "south", fighterId: "a" });
        session.dispatch({ type: "strike", sideId: "south", fighterId: "a", targetId: "x" });
      } else {
        session.dispatch({ type: "activate", sideId: "north", fighterId: "x" });
        session.dispatch({ type: "endActivation", sideId: "north" });
      }
      until(() => !session.busy);
    }
    expect(session.state.phase).toBe("walking");
    const types = typesOf(heard);
    expect(types.slice(types.indexOf("fighterDown"), types.indexOf("fightEnded") + 1)).toEqual(["fighterDown", "activationEnded", "fightEnded"]);
    const { round } = session.state;
    session.dispatch({ type: "attack", sideId: "south", fighterIds: ["a"], targetId: "z" });
    expect(until(() => session.state.phase === "fighting" && session.state.activation === null)).toBe(true);
    expect(session.state.round).toBe(round + 1);
  });
});
