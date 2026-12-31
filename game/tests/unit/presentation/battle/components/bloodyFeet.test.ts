import { describe, expect, it } from "vitest";
import type { Point } from "../../../../../src/domain/battle/point";
import { heightOf } from "../../../../../src/domain/battle/point";
import { BloodyFeet } from "../../../../../src/presentation/battle/components/bloodyFeet";
import { BattleBearers } from "../../../../../src/presentation/battle/components/components";
import { BLOOD } from "../../../../../src/presentation/battle/fighterFigure";
import { settle } from "./battleBearers";

const POOL = { stains: { of: BLOOD, at: { x: 2, y: 0, z: 0 }, wide: 0.6 } };

/** A board with a pool of blood 2 m along it, and whoever goes over it. */
class Walk {
  readonly battle = new BattleBearers();
  readonly feet = new BloodyFeet();

  /** They go along it from one spot to another, a look at them each time they have gone so far. */
  go(from: number, to: number, { look = 0.05, id = "meg", at = (along: number): Point => ({ x: along, z: 0 }) } = {}): void {
    const looks = Math.round(Math.abs(to - from) / look);
    for (let each = 0; each <= looks; each += 1) this.stand({ [id]: at(from + ((to - from) * each) / looks) });
  }

  stand(where: Readonly<Record<string, Point>>): void {
    settle(this.battle, { pool: POOL, ...Object.fromEntries(Object.entries(where).map(([id, at]) => [id, { treads: { at } }])) });
    this.feet.follow(this.battle);
  }

  get prints() {
    return this.feet.prints;
  }
}

describe("feet that have stepped in blood", () => {
  it("leave prints from there on, left and right in turn, each fainter, until nothing is left on them", () => {
    const walk = new Walk();
    walk.go(0, 1.3);
    expect(walk.prints).toEqual([]);
    walk.go(1.3, 20);
    const { prints } = walk;
    expect(prints.length).toBeGreaterThan(5);
    expect(Math.min(...prints.map(({ x }) => x))).toBeGreaterThan(1.3);
    expect(Math.max(...prints.map(({ x }) => x))).toBeLessThan(12);
    expect(prints.every(({ z }, index) => index === 0 || Math.sign(z) === -Math.sign(prints[index - 1]!.z))).toBe(true);
    // In the pool itself they get as much on them again.
    const after = prints.filter(({ x }) => x > 2.7);
    expect(after.map(({ width }) => width)).toEqual(after.map(({ width }) => width).toSorted((one, other) => other - one));
    expect(after.at(-1)!.width).toBeLessThan(after[0]!.width);
    expect(walk.battle.givenTo("meg", "bloodyFeet")).toBeNull();
  });

  it("leave prints as far as that however seldom one looks, as on a slow machine", () => {
    const [often, seldom] = [new Walk(), new Walk()];
    often.go(0, 9, { look: 0.02 });
    seldom.go(0, 9, { look: 0.9 });
    expect(seldom.prints.length).toBeGreaterThan(10);
    expect(Math.abs(seldom.prints.at(-1)!.x - often.prints.at(-1)!.x)).toBeLessThan(1);
  });

  it("point the way they go", () => {
    const walk = new Walk();
    walk.go(0, 5);
    expect(walk.prints.every(({ turn }) => Math.abs(turn - Math.PI / 2) < 0.001)).toBe(true);
  });

  it("get nothing on them on a floor over the pool, beside it, or standing still", () => {
    const walk = new Walk();
    walk.go(0, 9, { id: "above", at: (x) => ({ x, y: 2.8, z: 0 }) });
    walk.go(0, 9, { id: "beside", at: (x) => ({ x, z: 1.2 }) });
    walk.stand({ still: { x: 6, z: 0 } });
    walk.stand({ still: { x: 6, z: 0 } });
    expect(walk.prints).toEqual([]);
  });

  it("leave none where somebody was put elsewhere at once, and none on stairs", () => {
    const walk = new Walk();
    walk.stand({ meg: { x: 0, z: 0 } });
    walk.stand({ meg: { x: 8, z: 0 } });
    walk.go(8, 12);
    expect(walk.prints).toEqual([]);
    walk.go(1.5, 2.2);
    const onLevel = walk.prints.length;
    walk.go(2.2, 6, { at: (x) => ({ x, y: x - 2.2, z: 0 }) });
    expect(walk.prints.filter((print) => heightOf(print) > 0)).toEqual([]);
    expect(walk.prints.length).toBe(onLevel);
  });

  it("are clean again, and the board too, once the battle has gone back", () => {
    const walk = new Walk();
    walk.go(0, 4);
    expect(walk.prints).not.toEqual([]);
    walk.feet.clean(walk.battle);
    expect(walk.prints).toEqual([]);
    walk.go(4, 9);
    expect(walk.prints).toEqual([]);
  });
});
