import { describe, expect, it } from "vitest";
import { sharesOver } from "../../../../src/domain/battle/footprint";
import type { Point } from "../../../../src/domain/battle/point";
import { SeededRandom } from "../../../../src/infrastructure/random/seededRandom";
import { Screens } from "../../../../src/rules/battle/screens";
import { obstacleOn } from "../../support/battleFixtures";

/** How large the board is that things are strewn over, in metres. */
const SIDE = 60;

describe("what stands between two spots", () => {
  it("is found wherever it stands and however large it is, just as if everything were looked at", () => {
    const random = new SeededRandom(11);
    const somewhere = (): Point => ({ x: random.next() * SIDE, z: random.next() * SIDE });
    const things = Array.from({ length: 60 }, (_, index) => {
      const { x, z } = somewhere();
      const thing = obstacleOn({ x0: x, z0: z, x1: x + random.next() * 14, z1: z + random.next() * 3 });
      return { ...thing, footprint: { ...thing.footprint, turn: index * 7 } };
    });
    const screens = new Screens(things);
    const found = Array.from({ length: 300 }, () => {
      const [from, to] = [somewhere(), somewhere()];
      const isBetween = ({ footprint }: (typeof things)[number]) => sharesOver(footprint, from, to) !== null;
      const inAll = things.some(isBetween);
      expect(screens.hasBetween(from, to, (thing) => isBetween(thing as (typeof things)[number]))).toBe(inAll);
      return inAll;
    });
    expect(new Set(found)).toEqual(new Set([true, false]));
  });

  it("isn't asked about anything far off the line", () => {
    const asked: number[] = [];
    const screens = new Screens([5, 25, 45].map((x) => obstacleOn({ x0: x, z0: 5, x1: x + 1, z1: 6 })));
    screens.hasBetween({ x: 2, z: 5.5 }, { x: 10, z: 5.5 }, ({ footprint }) => {
      asked.push(Math.round(footprint.at.x));
      return false;
    });
    expect(new Set(asked)).toEqual(new Set([6]));
  });
});
