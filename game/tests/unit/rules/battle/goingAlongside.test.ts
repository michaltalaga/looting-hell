import { describe, expect, it } from "vitest";
import type { BattleFighter } from "../../../../src/domain/battle/battleState";
import { passesClear } from "../../../../src/domain/battle/passing";
import type { Point } from "../../../../src/domain/battle/point";
import type { TacticalState } from "../../../../src/domain/battle/tacticalState";
import { walksOf } from "../../../../src/domain/battle/walks";
import { AlternatingTurns } from "../../../../src/rules/battle/tactics/alternatingTurns";
import { battleOf, boardOf, fighterOf, obstacleOn, tacticalContext, tacticalOf, walkedBy } from "../../support/battleFixtures";
import { ScriptedRandom } from "../../support/fixtures";

const at = (x: number, z: number): Point => ({ x, z });

describe("whether the next of a side needn't wait for those still walking", () => {
  const band = ["a", "b", "c"].map((id) => fighterOf(id, "south"));
  const foes = ["x", "y"].map((id) => fighterOf(id, "north"));
  const fight = (more: Partial<TacticalState>, fighters: readonly BattleFighter[] = [...band, ...foes]) => new AlternatingTurns().goesAlongside(tacticalOf([...fighters], more));
  const acting = { activation: { fighterId: "c", did: [walkedBy(2)] } };

  it("is so once the enemy has let two of its turns in a row go unanswered", () => {
    expect(fight({ spent: ["x", "a", "y", "b"], ...acting })).toBe(true);
    expect(fight({ spent: ["x", "y", "a", "b"] })).toBe(true);
  });

  it("isn't so while the side can't know it yet, though the enemy has no turn left", () => {
    expect(fight({ spent: ["a", "x", "y"], ...acting })).toBe(false);
    expect(fight({ spent: ["x", "a", "y", "b"] })).toBe(false);
    expect(fight({ spent: [] })).toBe(false);
  });

  it("isn't so while one of the enemy may still act, one who has only just joined the fight too", () => {
    expect(fight({ spent: ["x", "a", "b"], ...acting })).toBe(false);
    expect(fight({ spent: ["x", "a", "b"], ...acting, unaware: ["y"] })).toBe(true);
  });

  it("isn't so while a blow is on its way, nor outside a fight", () => {
    const striking = { ...(band[1] as BattleFighter), blow: { defenderId: "x", weaponId: "w", seconds: 0, landsAt: 1, lasts: 2 } } as unknown as BattleFighter;
    expect(fight({ spent: ["x", "a", "y", "b"], ...acting }, [band[0] as BattleFighter, striking, band[2] as BattleFighter, ...foes])).toBe(false);
    expect(fight({ spent: ["x", "y", "a", "b"], phase: "walking" })).toBe(false);
  });
});

describe("whether somebody can set out among others on their way", () => {
  const walker = { at: at(0, 0), route: [at(0, 1.2), at(0, 2.4)] };

  it("can where the ways are apart, cross at another time, or lead the same way one behind the other", () => {
    expect(passesClear(walker, [])).toBe(true);
    expect(passesClear(walker, [{ at: at(2, 0), route: [at(2, 1.2), at(2, 2.4)] }])).toBe(true);
    expect(passesClear(walker, [{ at: at(-0.9, 2.4), route: [at(3, 2.4)] }])).toBe(true);
    expect(passesClear(walker, [{ at: at(0, 1.2), route: [at(0, 2.4), at(0, 3.6)] }])).toBe(true);
  });

  it("can right above or below the others, on another floor of a house", () => {
    const upstairs = (z: number): Point => ({ x: 0, z, y: 2.6 });
    expect(passesClear(walker, [{ at: upstairs(2.4), route: [upstairs(0)] }])).toBe(true);
  });

  it("can't where they would meet, or pass too near, be it only at the very end", () => {
    expect(passesClear(walker, [{ at: at(0, 2.4), route: [at(0, 0)] }])).toBe(false);
    expect(passesClear(walker, [{ at: at(1.2, 1.2), route: [at(-1.2, 1.2)] }])).toBe(false);
    expect(passesClear(walker, [{ at: at(3, 2.4), route: [at(0.5, 2.4)] }])).toBe(false);
  });
});

describe("where a fighter can walk, as far as their side knows", () => {
  const wall = obstacleOn({ x0: 0, z0: 9, x1: 9, z1: 9.6 });
  const board = boardOf({ width: 24, depth: 24, obstacles: [wall] });
  const context = tacticalContext(new ScriptedRandom([0]), board);
  const { space } = context;
  const cell = (x: number, z: number) => space.cellAt(at(x, z)) as Point;
  const walker = fighterOf("a", "south", { at: cell(6, 6) });
  const walks = (...others: readonly BattleFighter[]) => walksOf(battleOf([walker, ...others], { board }), walker, 6, context).map(({ to, steps }) => ({ to, steps }));

  it("isn't narrowed by an enemy nobody of the side sees, which would give them away", () => {
    const hidden = fighterOf("x", "north", { at: cell(10, 11) });
    expect(context.tactics.sees(walker, hidden, space)).toBe(false);
    expect(walks(hidden)).toEqual(walks());
    // Once a friend sees them, all of the side go by it.
    const watcher = fighterOf("b", "south", { at: cell(14, 11) });
    expect(walks(watcher, hidden)).not.toEqual(walks(watcher));
  });

  it("takes a friend on their way for standing where they are bound", () => {
    const [from, bound] = [cell(8, 6), cell(8, 8)];
    const isOffered = (spot: Point, friend: BattleFighter) => walks(friend).some(({ to }) => space.sameCell(to, spot));
    const friend = fighterOf("b", "south", { at: from });
    expect([isOffered(from, friend), isOffered(bound, friend)]).toEqual([false, true]);
    const leaving = { ...friend, route: [bound] };
    expect([isOffered(from, leaving), isOffered(bound, leaving)]).toEqual([true, false]);
  });
});
