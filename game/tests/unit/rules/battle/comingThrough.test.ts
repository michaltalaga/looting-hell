import { describe, expect, it } from "vitest";
import type { TacticalContext } from "../../../../src/application/battle/tactics/tacticalCommands";
import { handleTacticalCommand } from "../../../../src/application/battle/tactics/tacticalCommands";
import { landBlow } from "../../../../src/application/battle/tactics/landBlow";
import type { BattleFighter } from "../../../../src/domain/battle/battleState";
import { findBattleFighter } from "../../../../src/domain/battle/battleState";
import type { Board } from "../../../../src/domain/battle/board";
import { doorsOf } from "../../../../src/domain/battle/doors";
import { isInPassage } from "../../../../src/domain/battle/passages";
import type { Point } from "../../../../src/domain/battle/point";
import { metresAcross } from "../../../../src/domain/battle/point";
import type { GridSpace } from "../../../../src/domain/battle/ports/gridSpace";
import { endsOf, levelOf } from "../../../../src/domain/battle/storeys";
import type { TacticalCommand } from "../../../../src/domain/battle/tacticalCommand";
import type { TacticalState } from "../../../../src/domain/battle/tacticalState";
import { SeededRandom } from "../../../../src/infrastructure/random/seededRandom";
import { FreeSpace } from "../../../../src/rules/battle/free/freeSpace";
import { HexSpace } from "../../../../src/rules/battle/hexSpace";
import { TacticalAi } from "../../../../src/rules/battle/tactics/tacticalAi";
import { AVERAGE, battleOf, fighterOf, tacticalContext, tacticalOf } from "../../support/battleFixtures";
import { housed, TALL_HOUSE } from "../../support/houses";

/** Nobody falls in these. */
const STURDY = 1000;
/** Those who walk through half of a house in a turn, and those who get round all of it. */
const SLOW = { ...AVERAGE, points: 4 };
const QUICK = { ...AVERAGE, points: 10 };

const { board, at } = housed({}, TALL_HOUSE);
const ai = new TacticalAi();
const theirs = (id: string, where: Point, stats = QUICK) => fighterOf(id, "north", { at: where, stats, wounds: STURDY, woundsLeft: STURDY });
const ours = (id: string, where: Point) => fighterOf(id, "south", { at: where, stats: QUICK, wounds: STURDY, woundsLeft: STURDY });

const GROUNDS: readonly (readonly [string, (on: Board) => GridSpace])[] = [["on hexes", (on) => new HexSpace(on)], ["where they go anywhere", (on) => new FreeSpace(on)]];

describe.each(GROUNDS)("the computer's fighters in houses, %s", (_, groundOf) => {
  const ground = groundOf(board).withOpen(doorsOf(board).map(({ id }) => id));
  const context: TacticalContext = { ...tacticalContext(new SeededRandom(1), board), space: ground };
  const upstairs = board.stairs.find((stairs) => levelOf(stairs.at) === 0)!;
  const isInTheWay = (cell: Point) => isInPassage(board, ground, cell);
  const fight = (fighters: readonly BattleFighter[], more: Partial<TacticalState> = {}) => tacticalOf(fighters, { sideToAct: "north", opener: "north", ...more, battle: battleOf(fighters, { board }) });
  const actingNow = (fighterId: string, fighters: readonly BattleFighter[]) => fight(fighters, { activation: { fighterId, did: [] } });
  const placeOf = (state: TacticalState, id: string) => findBattleFighter(state.battle, id)?.at as Point;

  /** So many free places of a floor, the nearest to a spot first, each with room for one. */
  function placesBy(spot: Point, level: number, count: number, may: (cell: Point) => boolean = () => true): readonly Point[] {
    const near = ground.cells.filter((cell) => levelOf(cell) === level && metresAcross(cell, spot) < 5 && may(cell)).toSorted((one, other) => metresAcross(one, spot) - metresAcross(other, spot));
    return near.reduce<readonly Point[]>((so, cell) => (so.length < count && !so.some((taken) => ground.crowds(taken, cell)) ? [...so, cell] : so), []);
  }

  /** Does what the computer says and all that comes of it. */
  function after(state: TacticalState, command: TacticalCommand): TacticalState {
    const outcome = handleTacticalCommand(state, command, context);
    if (!outcome.ok) throw new Error(`refused: ${outcome.refusal.code}`);
    return landBlow({ ...outcome.state, battle: context.playback.advance(outcome.state.battle, 60) }, context).state;
  }

  /** Whoever the computer has act in the rounds that follow, in order, and what each does; the player's own do nothing meanwhile. */
  function played(from: TacticalState, rounds: number) {
    let state = from;
    const turns: { readonly round: number; readonly id: string; readonly did: TacticalCommand["type"][] }[] = [];
    while (state.round < from.round + rounds && state.phase === "fighting") {
      if (state.sideToAct === "south") {
        const next = state.battle.fighters.find((one) => one.sideId === "south" && context.turns.isYetToAct(state, one));
        state = after(state, next && !state.activation ? { type: "activate", sideId: "south", fighterId: next.id } : { type: "endActivation", sideId: "south" });
        continue;
      }
      const command = ai.decide(state, "north", context) as TacticalCommand;
      if (command.type === "activate") turns.push({ round: state.round, id: command.fighterId, did: [] });
      else if (command.type !== "endActivation") turns.at(-1)?.did.push(command.type);
      state = after(state, command);
    }
    return { state, turns };
  }

  it("all come down after somebody who has left their floor, though they stood close round the head of the stairs", () => {
    const { head } = endsOf(upstairs);
    const crowd = placesBy(head, 1, 5).map((where, index) => theirs(`x${index}`, where));
    const [goal] = placesBy(at(2.5, -1), 0, 1) as [Point];
    const { state, turns } = played(fight([ours("a", goal), ...crowd]), 5);
    expect(crowd).toHaveLength(5);
    for (const { id } of crowd) expect(levelOf(placeOf(state, id))).toBe(0);
    // Between the walls there is room for so many round one.
    expect(new Set(turns.filter(({ did }) => did.includes("strike")).map(({ id }) => id)).size).toBeGreaterThanOrEqual(3);
  });

  it("act first with whoever can do something, and last with whoever can't, however near those are", () => {
    // One fights at the foot of the stairs, where there is no room beside them, so the one right over the player's own can't come down yet.
    const { foot } = endsOf(upstairs);
    const [below] = placesBy(foot, 0, 1);
    const reached = placesBy(foot, 0, 1, (cell) => ground.touches(cell, below as Point) && !ground.crowds(cell, below as Point))[0] as Point;
    const [above] = placesBy(reached, 1, 1, (cell) => !isInTheWay(cell)) as [Point];
    const [far] = placesBy(at(9.5, 3), 0, 1) as [Point];
    const crowd = [theirs("above", above), theirs("far", far, SLOW), theirs("below", below as Point)];
    expect(ground.distance(above, reached)).toBeLessThan(ground.distance(far, reached));
    const { turns } = played(fight([ours("a", reached), ...crowd]), 5);
    expect(turns[0]?.id).toBe("below");
    for (const round of new Set(turns.map((turn) => turn.round))) {
      const busy = turns.filter((turn) => turn.round === round).map(({ did }) => did.length > 0);
      expect(busy).toEqual(busy.toSorted((one, other) => Number(other) - Number(one)));
    }
    expect(turns.filter(({ id }) => id === "far").at(-1)?.did).toContain("strike");
  });

  describe("at a door", () => {
    const door = doorsOf(board).toSorted((one, other) => other.ground.at.x - one.ground.at.x)[0]!;
    const beside = (across: number) => ground.cellAt({ x: door.ground.at.x + across, z: door.ground.at.z }) as Point;
    const inDoorway = placesBy(beside(-0.3), 0, 1, isInTheWay)[0] as Point;
    const enemy = placesBy(beside(-1.8), 0, 1, (cell) => ground.touches(cell, inDoorway) && !ground.crowds(cell, inDoorway))[0] as Point;
    const outside = placesBy(beside(2), 0, 1, (cell) => !isInTheWay(cell) && cell.x > door.ground.at.x)[0] as Point;

    it("make room for those behind, still striking whom they fight", () => {
      const state = actingNow("first", [ours("a", enemy), theirs("first", inDoorway), theirs("second", outside, SLOW)]);
      const aside = ai.decide(state, "north", context) as Extract<TacticalCommand, { type: "walk" }>;
      expect(aside.type).toBe("walk");
      expect(isInTheWay(aside.to)).toBe(false);
      expect(ai.decide(after(state, aside), "north", context)?.type).toBe("strike");
      const { turns } = played(fight([ours("a", enemy), theirs("first", inDoorway), theirs("second", outside, SLOW)]), 2);
      expect(turns.some(({ id, did }) => id === "second" && did.includes("strike"))).toBe(true);
    });

    it("go in by the other door while that one is taken, but wait clear of it where the way round is far too long", () => {
      const others = [ours("a", enemy), theirs("first", inDoorway)];
      /** Where the second of them gets to in a turn, and what they may do so. */
      const second = (stats: typeof QUICK) => {
        const fighter = theirs("second", outside, stats);
        const state = actingNow("second", [...others, fighter]);
        const command = ai.decide(state, "north", context) as TacticalCommand;
        return { state: after(state, command), command };
      };
      const round = second(QUICK);
      expect(round.command.type).toBe("walk");
      expect(isInTheWay(placeOf(round.state, "second"))).toBe(false);
      const { turns } = played(round.state.activation ? after(round.state, { type: "endActivation", sideId: "north" }) : round.state, 3);
      expect(turns.some(({ id, did }) => id === "second" && did.includes("strike"))).toBe(true);
      const { state, command } = second(SLOW);
      expect(command.type).not.toBe("strike");
      const waits = placeOf(state, "second");
      expect(isInTheWay(waits)).toBe(false);
      expect(metresAcross(waits, inDoorway)).toBeLessThanOrEqual(metresAcross(outside, inDoorway));
    });

    it("go for whoever they can get to rather than for one who is nearer, with friends all round them", () => {
      const [further] = placesBy({ x: outside.x, z: outside.z + 5 }, 0, 1) as [Point];
      expect(ground.distance(outside, enemy)).toBeLessThan(ground.distance(outside, further));
      const { turns, state } = played(fight([ours("a", enemy), ours("b", further), theirs("first", inDoorway), theirs("second", outside, SLOW)]), 3);
      expect(turns.some(({ id, did }) => id === "second" && did.includes("strike"))).toBe(true);
      expect(findBattleFighter(state.battle, "b")?.woundsLeft).toBeLessThan(STURDY);
    });

    it("stay and strike where nobody is behind them, or whoever is there can do so too", () => {
      expect(ai.decide(actingNow("first", [ours("a", enemy), theirs("first", inDoorway)]), "north", context)?.type).toBe("strike");
      const across = placesBy(enemy, 0, 1, (cell) => !isInTheWay(cell) && ground.touches(cell, enemy) && !ground.crowds(cell, enemy) && !ground.crowds(cell, inDoorway))[0] as Point;
      expect(ai.decide(actingNow("first", [ours("a", enemy), theirs("first", inDoorway), theirs("second", across)]), "north", context)?.type).toBe("strike");
    });
  });
});
