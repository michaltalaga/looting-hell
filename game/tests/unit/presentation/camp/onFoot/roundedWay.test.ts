import { describe, expect, it } from "vitest";
import { RoundedWay } from "../../../../../src/presentation/camp/onFoot/roundedWay";
import { apart } from "../../../../../src/presentation/camp/onFoot/wayRound";

const LOOK = 0.05;
/** So little further along, whoever is ahead at a sharp bend has hardly moved. */
const HAIR = 0.002;
/** An L, ten metres and ten metres, and a last corner with little room. */
const CORNERS = [{ x: 0, z: 10 }, { x: 0, z: 0 }, { x: 10, z: 0 }, { x: 10, z: 1 }];
const along = (way: RoundedWay) => Array.from({ length: Math.floor(way.long / LOOK) }, (_, step) => way.at(step * LOOK));

describe("a way with bends for corners", () => {
  it("begins and ends where it is to, and goes on straight past both", () => {
    const way = new RoundedWay(CORNERS, 2);
    expect(way.at(0)).toMatchObject({ x: 0, z: 10 });
    expect(way.at(way.long)).toMatchObject({ x: expect.closeTo(10) as number, z: expect.closeTo(1) as number });
    expect(way.at(-1)).toMatchObject({ x: 0, z: 11 });
    expect(way.at(way.long + 1)).toMatchObject({ x: expect.closeTo(10) as number, z: expect.closeTo(2) as number });
  });

  it("turns little by little, never on the spot, and cuts its corners", () => {
    const way = new RoundedWay(CORNERS, 2);
    const places = along(way);
    const turned = places.slice(1).map(({ turn }, index) => Math.abs(((turn - places[index]!.turn + 540) % 360) - 180));
    expect(Math.max(...turned)).toBeLessThan(12);
    expect(Math.min(...places.map((place) => apart(place, { x: 0, z: 0 })))).toBeGreaterThan(0.5);
    expect(way.long).toBeLessThan(21);
  });

  it("has whoever follows stay as far behind as they are to, round a bend too", () => {
    const way = new RoundedWay(CORNERS, 2);
    for (let far = 3; far < way.long; far += 0.5) expect(apart(way.at(far), way.at(way.behind(far, 2.5)))).toBeCloseTo(2.5, 1);
  });

  it("has them swing round whoever is ahead where the way doubles back, as far behind as ever and never at once elsewhere", () => {
    const way = new RoundedWay([{ x: 0, z: 10 }, { x: 0, z: 0 }, { x: 0.5, z: 0 }, { x: 0.5, z: 10 }], 2);
    const looks = Array.from({ length: Math.floor((way.long - 3) / HAIR) }, (_, look) => way.trailing(3 + look * HAIR, 2.5));
    for (const [look, at] of looks.entries()) expect(apart(at, way.at(3 + look * HAIR))).toBeCloseTo(2.5, 2);
    expect(Math.max(...looks.slice(1).map((at, index) => apart(at, looks[index]!)))).toBeLessThan(LOOK * 10);
  });

  it("says how far along it comes nearest to a place", () => {
    expect(new RoundedWay(CORNERS.slice(0, 2), 2).nearest({ x: 3, z: 9.95 })).toBeLessThan(0.2);
    const way = new RoundedWay(CORNERS, 2);
    expect(apart(way.at(way.nearest({ x: 1, z: 0 })), { x: 1, z: 0 })).toBeLessThan(0.5);
    // Between two corners too, where the way has nothing but a straight line.
    expect(way.nearest({ x: 4, z: 6 })).toBeCloseTo(4);
  });
});
