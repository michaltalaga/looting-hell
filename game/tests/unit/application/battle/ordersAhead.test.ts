import { describe, expect, it } from "vitest";
import { TacticalBattle } from "../../../../src/application/battle/tactics/tacticalBattle";
import { TacticalSession } from "../../../../src/application/battle/tactics/tacticalSession";
import { describeTacticalRefusal } from "../../../../src/application/battle/tactics/whyNot";
import { battleAfter } from "../../../../src/domain/battle/applyTacticalEvent";
import type { BattleFighter } from "../../../../src/domain/battle/battleState";
import { findBattleFighter, isStanding } from "../../../../src/domain/battle/battleState";
import type { Point } from "../../../../src/domain/battle/point";
import type { Prize } from "../../../../src/domain/battle/prize";
import type { TacticalController } from "../../../../src/domain/battle/ports/tacticalController";
import type { TacticalSessionEvent } from "../../../../src/domain/battle/tacticalEvents";
import type { TacticalState } from "../../../../src/domain/battle/tacticalState";
import { SimpleEventBus } from "../../../../src/infrastructure/events/simpleEventBus";
import { SeededRandom } from "../../../../src/infrastructure/random/seededRandom";
import { AVERAGE, battleOf, boardOf, fighterOf, obstacleOn, tacticalContext, tacticalOf, weaponOf } from "../../support/battleFixtures";
import { housed } from "../../support/houses";
import { FRAME, RecordingTacticalView } from "../../support/playedBattle";

/** Steps everybody has. */
const MOVE = 4;
/** Longer than any walk here, in seconds. */
const WALKED = 8;
const FIELD = boardOf({ width: 24, depth: 36 });

/** An enemy who lets every turn pass. */
const IDLE: TacticalController = {
  decide: (state, sideId) => {
    const ready = state.battle.fighters.find((fighter) => fighter.sideId === sideId && isStanding(fighter) && !state.spent.includes(fighter.id));
    return state.activation || !ready ? { type: "endActivation", sideId } : { type: "activate", sideId, fighterId: ready.id };
  },
};

/** A fight in round one, the player's side to act, between these: the player's go by letters from the beginning of the alphabet, the enemy from its end. */
function fightOf(places: Readonly<Record<string, readonly [number, number]>>, more: Partial<TacticalState> = {}, computer = IDLE, board = FIELD, prize: (at: (x: number, z: number) => Point) => Prize | undefined = () => undefined) {
  const random = new SeededRandom(3);
  const context = { ...tacticalContext(random, board), random };
  const cell = (x: number, z: number) => context.space.cellAt({ x, z }) as Point;
  const fighters = Object.entries(places).map(([id, [x, z]]) => fighterOf(id, id < "m" ? "south" : "north", { at: cell(x, z), stats: { ...AVERAGE, points: MOVE, wounds: 9 }, wounds: 9, woundsLeft: 9 }));
  const bus = new SimpleEventBus<TacticalSessionEvent>();
  const view = new RecordingTacticalView();
  const session = new TacticalSession(context, bus, tacticalOf(fighters, { battle: battleOf(fighters, { board, prize: prize(cell) }), ...more }));
  const battle = new TacticalBattle({ session, bus, sideId: "south", computer, kinds: [], view, finish: () => undefined });
  battle.start();
  const heard: string[] = [];
  battle.listen((event) => heard.push("fighterId" in event ? `${event.type} ${event.fighterId}` : event.type));
  const one = (id: string) => findBattleFighter(battle.state.battle, id) as BattleFighter;
  return {
    battle,
    session,
    view,
    heard,
    cell,
    one,
    space: context.space,
    choose: (fighterId: string) => battle.handle({ type: "chooseFighter", fighterId }),
    go: (x: number, z: number) => battle.handle({ type: "pointAtCell", at: cell(x, z) }),
    strike: (fighterId: string) => battle.handle({ type: "pointAtFighter", fighterId }),
    end: () => battle.handle({ type: "endActivation" }),
    standing: (id: string) => view.last.fighters.find((card) => card.id === id)?.standing,
    walking: () => battle.state.battle.fighters.filter(({ route }) => route.length > 0).map(({ id }) => id),
    isAt: (id: string, x: number, z: number) => context.space.sameCell(one(id).at, cell(x, z)),
    /** Lets this many seconds pass, or until something is so. */
    wait: (seconds: number, until = () => false) => {
      for (let passed = 0; passed < seconds && !until(); passed += FRAME) battle.frame(FRAME);
    },
  };
}

/** Who stands where and has done what, as the state of a battle has it. */
const howItStands = ({ battle, activation, spent, round }: TacticalState) => ({ activation, spent, round, places: battle.fighters.map(({ id, at }) => ({ id, x: at.x.toFixed(3), z: at.z.toFixed(3) })) });
/** The same as its events alone tell it, by which one goes back in a battle. */
const told = ({ steps }: TacticalSession) => howItStands(battleAfter(steps, steps.length));

describe("ordering what comes next while a fighter still walks", () => {
  it("offers whom one can strike once the door they are to open stands open", () => {
    const { board, at, doors } = housed();
    const spot = (x: number): readonly [number, number] => [at(x, 0).x, at(x, 0).z];
    const { battle, choose, go, strike, wait, heard, one } = fightOf({ a: spot(5.5), b: spot(-1.5), z: spot(2.5) }, {}, IDLE, board);
    choose("a");
    go(...spot(3.5));
    expect(battle.highlights.targets).toEqual([]);
    battle.handle({ type: "pointAtDoor", doorId: doors.east });
    expect(battle.highlights.targets).toEqual([one("z").at]);
    strike("z");
    wait(WALKED, () => heard.includes("strikeRolled"));
    expect(heard.filter((event) => ["walked a", "doorOpened", "strikeRolled"].includes(event))).toEqual(["walked a", "doorOpened", "strikeRolled"]);
  });

  it("lights what the one walking can do from where they are going, and has them go on as they get there", () => {
    const { battle, view, choose, go, heard, isAt, wait, walking, cell, space, standing } = fightOf({ a: [12, 4], z: [12, 32] });
    choose("a");
    go(12, 6);
    expect(battle.highlights.acting).toEqual(cell(12, 6));
    const farthest = Math.max(...battle.highlights.walks.map((at) => space.distance(at, cell(12, 6))));
    expect(farthest).toBe(MOVE - space.distance(cell(12, 4), cell(12, 6)));
    battle.considers({ type: "pointAtCell", at: cell(12, 8) });
    expect(battle.highlights.pointed).toEqual({ at: cell(12, 8), does: "walk" });
    go(12, 8);
    expect(view.last.notice).toBeNull();
    expect(battle.bound).toEqual([cell(12, 8)]);
    expect(heard.filter((event) => event === "walked a")).toHaveLength(1);
    wait(WALKED, () => isAt("a", 12, 8) && walking().length === 0);
    expect(heard.filter((event) => event === "walked a")).toHaveLength(2);
    expect(heard).not.toContain("tacticalRefused");
    expect(standing("a")).toBe("spent");
  });

  it("offers whoever goes to what the band has come for the steps they have left with it on their back", () => {
    const { battle, session, choose, go, wait, walking, cell, space } = fightOf({ a: [12, 4], z: [12, 32] }, {}, IDLE, FIELD, (at) => ({ propId: "strongbox", name: "the strongbox", sideId: "south", at: at(12, 6), carrierId: null, wayOut: [at(2, 2)] }));
    choose("a");
    go(12, 6);
    const farthest = () => Math.max(0, ...battle.highlights.walks.map((at) => space.distance(at, cell(12, 6))));
    const offeredAhead = farthest();
    expect(battle.state.battle.prize?.carrierId).toBeNull();
    wait(WALKED, () => walking().length === 0);
    expect(battle.state.battle.prize?.carrierId).toBe("a");
    expect(farthest()).toBe(offeredAhead);
    expect(offeredAhead).toBeLessThan(session.context.tactics.means(battle.state.battle.fighters[0] as BattleFighter, {}).steps - space.distance(cell(12, 4), cell(12, 6)));
  });

  it("lets the next fighter be chosen and sent: they go once the walk is over and the enemy has had their turn", () => {
    const { battle, heard, choose, go, one, standing, wait, walking, isAt, cell } = fightOf({ a: [8, 4], b: [16, 4], z: [12, 32] });
    choose("a");
    go(8, 6);
    choose("b");
    expect([standing("a"), standing("b")]).toEqual(["underWay", "acting"]);
    expect([...battle.selection]).toEqual(["b"]);
    go(16, 6);
    expect(standing("b")).toBe("acting");
    expect(battle.bound).toEqual([cell(8, 6), cell(16, 6)]);
    expect(walking()).toEqual(["a"]);
    wait(WALKED, () => one("b").route.length > 0);
    expect(isAt("a", 8, 6)).toBe(true);
    expect(heard).toEqual(["activated a", "walked a", "activationEnded a", "activated z", "activationEnded z", "activated b", "walked b"]);
    wait(WALKED);
    expect(isAt("b", 16, 6)).toBe(true);
    // With steps left, they are still the one acting.
    expect(battle.state.activation?.fighterId).toBe("b");
  });

  it("points at whoever gets the next order, and in the enemy's turn at the enemy who acts", () => {
    const { battle, view, choose, go, standing, wait } = fightOf({ a: [8, 4], b: [16, 4], z: [12, 12] });
    choose("a");
    go(8, 6);
    expect([...battle.active]).toEqual(["a"]);
    choose("b");
    expect([...battle.active]).toEqual(["b"]);
    expect(view.last.enemies.map((card) => card.standing)).toEqual(["ready"]);
    wait(WALKED, () => battle.state.activation?.fighterId === "z");
    expect([...battle.active]).toEqual(["z"]);
    expect(view.last.enemies.map((card) => [card.standing, card.chosen])).toEqual([["acting", true]]);
    expect([...battle.selection]).toEqual(["b"]);
    expect(standing("b")).toBe("acting");
    wait(WALKED);
    expect([...battle.active]).toEqual(["b"]);
  });

  it("strikes as ordered on getting there, and marks the enemy until then", () => {
    const { battle, one, choose, go, strike, heard, space, standing, wait } = fightOf({ a: [12, 4], z: [12, 7.2] });
    choose("a");
    const beside = battle.highlights.walks.find((at) => space.touches(at, one("z").at)) as Point;
    go(beside.x, beside.z);
    expect(battle.highlights.aims.map(({ fighterId }) => fighterId)).toEqual(["z"]);
    strike("z");
    expect(battle.highlights).toMatchObject({ targets: [one("z").at], aims: [], walks: [] });
    expect(standing("a")).toBe("underWay");
    expect(heard).not.toContain("swung");
    wait(WALKED);
    expect(heard).toContain("strikeRolled");
    expect(heard).toContain("activationEnded a");
  });

  it("counts whoever strikes with the last of their points as having acted from the moment they swing, never as ready again", () => {
    const { choose, strike, standing, heard, wait } = fightOf({ a: [12, 4], b: [4, 4], z: [12, 5] }, { arms: { a: [weaponOf("Maul", { points: MOVE })] } });
    choose("a");
    strike("z");
    const shown = new Set<string | undefined>();
    wait(WALKED, () => {
      if (heard.includes("swung")) shown.add(standing("a"));
      return heard.includes("activationEnded a");
    });
    expect([...shown]).toEqual(["spent"]);
    expect(standing("b")).toBe("ready");
  });

  it("has whoever strikes with points left go on, and takes their next blow while the first is on its way", () => {
    const { choose, strike, standing, heard, wait } = fightOf({ a: [12, 4], b: [4, 4], z: [12, 5] });
    choose("a");
    strike("z");
    expect(standing("a")).toBe("acting");
    strike("z");
    wait(WALKED);
    expect(heard.filter((event) => event === "strikeRolled")).toHaveLength(2);
    expect(standing("a")).toBe("spent");
  });

  it("ends the turn of the one walking when told to, but not by a click on another while they could still strike", () => {
    const { battle, view, one, choose, go, end, space, standing, wait, heard } = fightOf({ a: [12, 4], b: [16, 4], z: [12, 7.2] });
    choose("a");
    const beside = battle.highlights.walks.find((at) => space.touches(at, one("z").at)) as Point;
    go(beside.x, beside.z);
    choose("b");
    expect(view.last.notice).not.toBeNull();
    expect(standing("a")).toBe("acting");
    end();
    expect(standing("a")).toBe("underWay");
    choose("b");
    expect(view.last.notice).toBeNull();
    expect(standing("b")).toBe("acting");
    wait(WALKED);
    expect(heard).toEqual(["activated a", "walked a", "tacticalRefused", "activationEnded a", "activated z", "activationEnded z", "activated b"]);
  });

  it("takes orders back: by letting go all that wait, by choosing somebody again theirs and all after", () => {
    const { battle, choose, go, space, standing, wait, isAt } = fightOf({ a: [8, 4], b: [12, 4], c: [16, 4], z: [12, 32] });
    choose("a");
    go(8, 6);
    choose("b");
    go(12, 6);
    choose("c");
    go(16, 6);
    expect(["a", "b", "c"].map(standing)).toEqual(["underWay", "ordered", "acting"]);
    choose("b");
    expect(["a", "b", "c"].map(standing)).toEqual(["underWay", "acting", "ready"]);
    expect(battle.highlights.acting).toEqual(space.cellAt({ x: 12, z: 4 }));
    // Whoever walks isn't done after all.
    choose("a");
    expect(["a", "b", "c"].map(standing)).toEqual(["acting", "ready", "ready"]);
    choose("c");
    go(16, 6);
    expect(battle.isOrderedAhead).toBe(true);
    battle.handle({ type: "letGo" });
    expect(battle.isOrderedAhead).toBe(false);
    wait(WALKED);
    expect(battle.state.activation?.fighterId).toBe("a");
    expect(isAt("c", 16, 4)).toBe(true);
  });

  it("lets go of one thing at a time: whoever was only chosen, then all orders that wait, and never of somebody who has begun", () => {
    const { battle, view, choose, go, standing, wait, isAt, heard } = fightOf({ a: [8, 4], b: [12, 4], c: [16, 4], z: [12, 32] });
    const letGo = () => battle.handle({ type: "letGo" });
    choose("a");
    go(8, 6);
    choose("b");
    go(12, 6);
    choose("c");
    letGo();
    expect(["a", "b", "c"].map(standing)).toEqual(["underWay", "acting", "ready"]);
    letGo();
    expect(["a", "b", "c"].map(standing)).toEqual(["acting", "ready", "ready"]);
    expect(view.last.notice).toBeNull();
    letGo();
    expect(view.last.notice).toBe(describeTacticalRefusal({ code: "alreadyBegun", fighterId: "a" }));
    wait(WALKED);
    expect(battle.state.activation?.fighterId).toBe("a");
    expect([isAt("a", 8, 6), isAt("b", 12, 4)]).toEqual([true, true]);
    expect(heard).not.toContain("deactivated a");
  });

  it("lets go of the one acting who has done nothing, or of one chosen once more with Shift: another may be chosen, or they again", () => {
    const { battle, session, view, choose, end, standing, heard, wait } = fightOf({ a: [8, 4], b: [16, 4], z: [12, 32] });
    choose("a");
    battle.handle({ type: "letGo" });
    expect([standing("a"), standing("b")]).toEqual(["ready", "ready"]);
    expect(battle.highlights).toMatchObject({ acting: null, walks: [], targets: [] });
    expect([battle.active.size, battle.selection.size]).toEqual([0, 0]);
    expect(view.last.yourTurn).toBe(true);
    // With nobody chosen there is nobody to let go of, and nothing to say.
    battle.handle({ type: "letGo" });
    expect(view.last.notice).toBeNull();
    choose("b");
    battle.handle({ type: "chooseFighter", fighterId: "b", add: true });
    expect(standing("b")).toBe("ready");
    expect(told(session)).toEqual(howItStands(session.state));
    choose("a");
    end();
    wait(WALKED);
    expect(heard).toEqual(["activated a", "deactivated a", "activated b", "deactivated b", "activated a", "activationEnded a", "activated z", "activationEnded z"]);
  });

  it("gives nobody orders who was only chosen: they give way to the next one chosen", () => {
    const { battle, choose, go, standing, wait, heard } = fightOf({ a: [8, 4], b: [16, 4], c: [20, 4], z: [12, 32] });
    choose("a");
    go(8, 6);
    choose("b");
    choose("c");
    expect([standing("b"), standing("c")]).toEqual(["ready", "acting"]);
    wait(WALKED);
    expect(battle.state.activation?.fighterId).toBe("c");
    expect(heard).not.toContain("activated b");
  });

  it("goes on through the enemy's turn, passes over whoever has orders with Tab, and on to the next round once all have acted", () => {
    const { battle, choose, end, go, standing, wait, isAt } = fightOf({ a: [8, 4], b: [12, 4], z: [12, 32] }, { spent: ["b"] });
    choose("a");
    end();
    expect(battle.state.sideToAct).toBe("north");
    battle.handle({ type: "nextFighter" });
    const first = ["a", "b"].find((id) => standing(id) === "acting") as string;
    go(first === "a" ? 8 : 12, 6);
    battle.handle({ type: "nextFighter" });
    expect(new Set(["a", "b"].map(standing))).toEqual(new Set(["acting", "ordered"]));
    wait(WALKED, () => battle.state.round === 2 && !battle.isOrderedAhead);
    wait(WALKED);
    expect(battle.state.round).toBe(2);
    expect(isAt(first, first === "a" ? 8 : 12, 6)).toBe(true);
  });

  it("refuses at once what couldn't be done by then, and leaves the rest as ordered", () => {
    const { battle, view, choose, go, heard, wait, isAt } = fightOf({ a: [8, 4], b: [16, 4], z: [12, 32] });
    choose("a");
    go(8, 6);
    choose("b");
    go(16, 6);
    go(16, 20);
    expect(view.last.notice).toBe("That is out of reach.");
    expect(heard.at(-1)).toBe("tacticalRefused");
    // The cell somebody is bound for is theirs already, and the one they leave is free.
    choose("b");
    battle.considers({ type: "pointAtCell", at: battle.bound[0] as Point });
    expect(battle.highlights.pointed).toBeNull();
    go(16, 6);
    wait(WALKED);
    expect(isAt("b", 16, 6)).toBe(true);
  });

  it("is called off, and says so, once somebody new comes in sight: whoever walks may strike them yet", () => {
    const { battle, view, choose, go, standing, wait, isAt } = fightOf({ a: [12, 4], b: [16, 4], z: [12, 17] });
    expect(battle.shown.fighters).toHaveLength(2);
    choose("a");
    go(12, 6);
    choose("b");
    go(16, 6);
    wait(WALKED, () => battle.shown.fighters.length > 2);
    expect(battle.isOrderedAhead).toBe(false);
    expect(view.last.notice).toContain("called off");
    expect(view.last.fighters.every(({ standing: is }) => is !== "ordered")).toBe(true);
    wait(WALKED);
    expect(standing("a")).toBe("acting");
    expect(isAt("b", 16, 4)).toBe(true);
  });

  it("is called off when whoever has orders is struck at meanwhile", () => {
    const striker: TacticalController = { decide: ({ activation }, sideId) => (activation ? { type: "strike", sideId, fighterId: "z", targetId: "b" } : { type: "activate", sideId, fighterId: "z" }) };
    const { battle, view, choose, go, end, one, wait, heard } = fightOf({ a: [4, 4], b: [16, 4], z: [16, 5] }, {}, striker);
    choose("a");
    go(4, 6);
    end();
    choose("b");
    end();
    expect(battle.isOrderedAhead).toBe(true);
    wait(WALKED, () => heard.includes("strikeRolled"));
    expect(battle.isOrderedAhead).toBe(false);
    expect(view.last.notice).toContain("called off");
    expect(one("b").woundsLeft).toBeLessThanOrEqual(9);
  });

  it("is called off, and says so, when an enemy in sight has taken the cell meanwhile", () => {
    let hasWalked = false;
    const taker: TacticalController = {
      decide: ({ activation, battle: { fighters } }, sideId) => {
        if (!activation) return { type: "activate", sideId, fighterId: "z" };
        if (hasWalked) return { type: "endActivation", sideId };
        hasWalked = true;
        return { type: "walk", sideId, fighterId: "z", to: taken ?? (fighters[0] as BattleFighter).at };
      },
    };
    const { battle, view, choose, go, end, cell, isAt, wait } = fightOf({ a: [4, 4], b: [16, 4], z: [16, 9] }, {}, taker);
    const taken = cell(16, 7);
    choose("a");
    go(4, 6);
    end();
    choose("b");
    go(16, 7);
    expect(battle.isOrderedAhead).toBe(true);
    wait(WALKED);
    expect(isAt("z", 16, 7)).toBe(true);
    expect(isAt("b", 16, 4)).toBe(true);
    expect(battle.isOrderedAhead).toBe(false);
    expect(view.last.notice).toContain("called off");
  });

  it("never says that it is the player's turn while what they ordered still waits", () => {
    const { battle, view, choose, go, end, one, wait } = fightOf({ a: [8, 4], b: [16, 4], z: [12, 32] });
    choose("a");
    go(8, 6);
    end();
    choose("b");
    go(16, 6);
    const said = new Set<string>();
    wait(WALKED, () => {
      if (battle.isOrderedAhead) said.add(view.last.turn);
      return one("b").route.length > 0;
    });
    expect(one("b").route.length).toBeGreaterThan(0);
    expect(said).not.toContain("Your turn");
  });

  it("forgets what waits as the player goes back in the battle, or leaves it", () => {
    const { battle, choose, go } = fightOf({ a: [8, 4], b: [16, 4], z: [12, 32] });
    choose("a");
    go(8, 6);
    choose("b");
    go(16, 6);
    battle.handle({ type: "retreat" });
    expect(battle.isOrderedAhead).toBe(false);
  });
});

describe("walking at the same time", () => {
  const LAST_TWO = { spent: ["z", "a"] };

  it("needs no waiting once the enemy let the last turn pass, as they have none left this round", () => {
    const { battle, session, view, choose, go, walking, wait, isAt } = fightOf({ a: [4, 4], b: [8, 4], c: [12, 4], d: [16, 4], z: [12, 32] }, LAST_TWO);
    choose("b");
    go(8, 7);
    expect(view.last.turn).toBe("Your turn");
    battle.frame(FRAME);
    choose("c");
    // Only chosen, they wait: the player may still go back to the one walking.
    expect(battle.state.activation?.fighterId).toBe("b");
    go(12, 7);
    expect(walking()).toEqual(["b", "c"]);
    battle.frame(FRAME);
    choose("d");
    go(16, 7);
    expect(walking()).toEqual(["b", "c", "d"]);
    wait(WALKED);
    expect(isAt("b", 8, 7) && isAt("c", 12, 7) && isAt("d", 16, 7)).toBe(true);
    expect(told(session)).toEqual(howItStands(session.state));
  });

  it("waits while the player can't know yet that the enemy has no turn left", () => {
    const { choose, go, walking, wait, one, heard } = fightOf({ a: [4, 4], b: [8, 4], c: [12, 4], z: [12, 32] }, { spent: ["a", "z"] });
    choose("b");
    go(8, 6);
    choose("c");
    go(12, 6);
    // Nobody of the enemy has a turn left, but only the turn coming straight back will show it.
    expect(walking()).toEqual(["b"]);
    wait(WALKED, () => one("c").route.length > 0);
    expect(walking()).toEqual(["c"]);
    expect(heard).not.toContain("activated z");
  });

  it("waits for a blow to land, and strikes only once everybody stands still", () => {
    const { choose, go, strike, walking, heard, wait } = fightOf({ a: [4, 4], b: [8, 4], c: [12, 4], z: [12, 5] }, LAST_TWO);
    choose("b");
    go(8, 7);
    choose("c");
    strike("z");
    expect(walking()).toEqual(["b"]);
    expect(heard).not.toContain("swung");
    wait(WALKED);
    expect(heard).toContain("swung");
  });

  it("sets out only once nobody is walked into, and never ends on the cell of another", () => {
    const { battle, choose, go, walking, wait, isAt, one } = fightOf({ a: [4, 4], b: [10, 6], c: [13, 6], z: [12, 32] }, LAST_TWO);
    choose("b");
    go(13, 8);
    choose("c");
    go(10, 8);
    let nearest = Infinity;
    wait(WALKED, () => {
      nearest = Math.min(nearest, Math.hypot(one("b").at.x - one("c").at.x, one("b").at.z - one("c").at.z));
      return !battle.isOrderedAhead && walking().length === 0;
    });
    expect(isAt("b", 13, 8) && isAt("c", 10, 8)).toBe(true);
    expect(nearest).toBeGreaterThan(0.85);
  });
});

describe("what ordering ahead says about enemies nobody sees", () => {
  /** A wall across the field, whoever stands behind it out of sight until one looks round its end. */
  const WALLED = boardOf({ width: 24, depth: 36, obstacles: [obstacleOn({ x0: 6, z0: 9.6, x1: 18, z1: 10.2 })] });
  const inFull = ({ battle, view }: ReturnType<typeof fightOf>) => JSON.stringify([view.last, battle.highlights, battle.bound, [...battle.selection], [...battle.atRest], battle.shown.fighters]);

  it("shows and offers the same whether somebody hides there or not, all the way until they are seen", () => {
    const places = { a: [5, 7], b: [16, 5], z: [22, 14] } as const;
    const pair = [fightOf(places, {}, IDLE, WALLED), fightOf({ ...places, y: [7.2, 11.4] }, {}, IDLE, WALLED)] as const;
    const [without, with_] = pair;
    const isHidden = () => with_.battle.shown.fighters.length === without.battle.shown.fighters.length;
    const both = (act: (one: ReturnType<typeof fightOf>) => void) => {
      pair.forEach(act);
      if (isHidden()) expect(inFull(with_)).toBe(inFull(without));
    };
    both(({ choose }) => choose("a"));
    both(({ go }) => go(5, 8.3));
    expect(isHidden()).toBe(true);
    // Among the hexes offered from there are some next to the hidden one, and some past them.
    const { walks } = with_.battle.highlights;
    expect(walks.some((at) => with_.space.touches(at, with_.one("y").at))).toBe(true);
    both(({ battle }) => battle.lookOverGround(true));
    both(({ choose }) => choose("b"));
    both(({ go }) => go(16, 8));
    both(({ choose }) => choose("a"));
    both(({ go }) => go(5, 11));
    let frames = 0;
    for (; frames < WALKED / FRAME && isHidden(); frames += 1) both(({ battle }) => battle.frame(FRAME));
    expect(frames).toBeGreaterThan(5);
    expect(isHidden()).toBe(false);
  });

  it("lets a way lead past somebody hidden, and ends it beside them, whoever walks along stopping too: the steps not taken are still theirs", () => {
    const { battle, session, choose, go, heard, wait, walking, one, space, cell, standing } = fightOf({ a: [2, 2], b: [4.8, 7], c: [12, 7], y: [5.1, 10.2], z: [22, 30] }, { spent: ["z", "y", "a"] });
    // Everybody is out of sight here until somebody stands right before them.
    session.context.tactics.sees = (viewer, target) => space.distance(viewer.at, target.at) <= 1;
    choose("b");
    go(4.8, 11.4);
    choose("c");
    go(12, 11.4);
    expect(battle.bound).toEqual([cell(4.8, 11.4), cell(12, 11.4)]);
    expect(walking()).toEqual(["b", "c"]);
    wait(WALKED, () => walking().length === 0);
    expect(heard).toContain("stoppedShort");
    expect(space.touches(one("b").at, one("y").at)).toBe(true);
    for (const id of ["b", "c"]) expect(one(id).at).toEqual(space.cellAt(one(id).at));
    expect(one("c").at.z).toBeLessThan(11);
    wait(FRAME);
    expect(standing("c")).toBe("acting");
    expect(battle.highlights.walks.length).toBeGreaterThan(0);
    expect(told(session)).toEqual(howItStands(session.state));
  });
});

it("gives an archer who has kept points enough their shot at whoever they first see where they have walked to", () => {
  const { battle, choose, go, standing, wait, isAt } = fightOf({ a: [12, 4], z: [12, 17] }, { arms: { a: [weaponOf("Bow", { reach: 14, damage: [1, 2] })] } });
  choose("a");
  go(12, 6);
  expect(battle.highlights.targets).toEqual([]);
  wait(WALKED);
  expect(isAt("a", 12, 6)).toBe(true);
  expect(battle.highlights.aims).toHaveLength(1);
  expect(standing("a")).toBe("acting");
});
