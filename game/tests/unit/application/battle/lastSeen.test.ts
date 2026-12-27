import { beforeEach, describe, expect, it } from "vitest";
import { LastSeen } from "../../../../src/application/battle/tactics/lastSeen";
import type { Point } from "../../../../src/domain/battle/point";
import { HexSpace } from "../../../../src/rules/battle/hexSpace";
import { battleOf, boardOf, fighterOf, obstacleOn } from "../../support/battleFixtures";

const space = new HexSpace(boardOf());
const cell = (x: number, z: number) => space.cellAt({ x, z }) as Point;
const FAR = cell(10, 2);

let lastSeen: LastSeen;

/** One look at the battle: where the player's fighter is, where the enemy, and whether the one sees the other. */
const look = (own: Point, enemy: Point, isSeen: boolean, { on = space, isDown = false } = {}) => {
  const foe = fighterOf("x", "north", { at: enemy, ...(isDown ? { activity: "down" as const } : {}) });
  lastSeen.look(battleOf([fighterOf("a", "south", { at: own }), foe]), "south", new Set(isSeen ? ["x"] : []), { space: on });
  return lastSeen.places;
};

beforeEach(() => {
  lastSeen = new LastSeen();
});

describe("where an enemy was last seen", () => {
  it("is where they stood as they went out of sight, wherever they go then, until they are seen again", () => {
    expect(look(FAR, cell(10, 12), false)).toEqual([]);
    expect(look(FAR, cell(10, 14), true)).toEqual([]);
    expect(look(FAR, cell(4, 16), false)).toEqual([cell(10, 14)]);
    expect(look(FAR, cell(3, 17), false)).toEqual([cell(10, 14)]);
    expect(look(FAR, cell(3, 12), true)).toEqual([]);
    expect(look(FAR, cell(3, 16), false)).toEqual([cell(3, 12)]);
  });

  it("is forgotten once one of the player's comes near and finds nobody there, but not behind a wall", () => {
    look(FAR, cell(10, 14), true);
    const walled = new HexSpace(boardOf({ obstacles: [obstacleOn({ x0: 2, z0: 12.4, x1: 18, z1: 13.2 })] }));
    expect(look(cell(10, 11.6), cell(4, 18), false, { on: walled })).toHaveLength(1);
    expect(look(cell(10, 11.6), cell(4, 18), false)).toEqual([]);
    expect(look(FAR, cell(4, 18), false)).toEqual([]);
  });

  it("is no matter once they have fallen, or the battle has gone back", () => {
    look(FAR, cell(10, 14), true);
    expect(look(FAR, cell(10, 14), false, { isDown: true })).toEqual([]);
    look(FAR, cell(10, 14), true);
    lastSeen.forget();
    expect(look(FAR, cell(10, 14), false)).toEqual([]);
  });
});
