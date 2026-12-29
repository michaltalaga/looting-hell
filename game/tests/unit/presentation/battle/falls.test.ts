import { describe, expect, it } from "vitest";
import type { FighterShown } from "../../../../src/application/view/battle/battlePicture";
import type { Obstacle } from "../../../../src/domain/battle/board";
import { covers } from "../../../../src/domain/battle/footprint";
import { STOREY } from "../../../../src/domain/battle/storeys";
import type { BakedBody } from "../../../../src/presentation/battle/babylon/bakedBody";
import type { Fall, FallingGround } from "../../../../src/presentation/battle/babylon/falls";
import { FallenBodies } from "../../../../src/presentation/battle/babylon/falls";
import { lyingSpots } from "../../../../src/presentation/battle/babylon/lyingSpots";
import { shownFighter } from "../../support/battleShown";
import { housed, TALL_HOUSE } from "../../support/houses";

/** A body of a few joints in a line from the spot it stands on: which way each clip lays it, across and ahead. */
function bodyLying(ways: Readonly<Record<string, readonly [number, number]>>): BakedBody {
  const names = Object.keys(ways);
  const joints = [0, 0.4, 0.8, 1.2, 1.6].map((far) => new Float32Array(names.flatMap((name) => [ways[name]![0] * far, 0, ways[name]![1] * far])));
  return { clips: new Map(names.map((name, row) => [name, { start: row, end: row, rate: 30 }])), joints } as unknown as BakedBody;
}

const PERSON = bodyLying({ death: [0, -1], "death-front": [0, 1], "death-side": [1, 0], "death-crumpled": [-1, 0] });
const OPEN: FallingGround = { obstacles: [], stairs: [] };
/** One that only falls on its back. */
const DOG = bodyLying({ death: [0, -1] });
/** One that only drops where it stands, and lies all about its spot. */
const HOUND = { clips: DOG.clips, joints: [[-0.3, -0.5], [-0.3, 0], [-0.3, 0.5], [0.3, -0.5], [0.3, 0], [0.3, 0.5], [0, 0]].map(([x, z]) => new Float32Array([x!, 0, z!])) } as unknown as BakedBody;
const fallen = (id: string, more: Partial<Pick<FighterShown, "at" | "facing">> = {}) => shownFighter(id, "south", { activity: "down", facing: { x: 0, z: 1.65 }, ...more });

/** How each of these came to lie, in the order they fell. */
function fallsOf(down: readonly FighterShown[], body = PERSON, ground: Partial<FallingGround> = {}): readonly Fall[] {
  const bodies = new FallenBodies();
  bodies.follow(down, () => body, { ...OPEN, ...ground });
  return down.map(({ id }) => bodies.fallOf(id)!);
}

/** Which way the head of one who fell facing +Z lies from where it stood, in radians. */
function headOf({ clip, turn }: Fall, body = PERSON): number {
  const { x, z } = lyingSpots(body, clip).at(-1)!;
  return Math.atan2(x, z) + turn;
}

/** Where the body of one who fell facing +Z lies, from where it stood. */
function groundOf({ clip, turn, thrown }: Fall, body: BakedBody) {
  return lyingSpots(body, clip).map(({ x, z }) => ({ x: thrown.x + x * Math.cos(turn) + z * Math.sin(turn), z: thrown.z + z * Math.cos(turn) - x * Math.sin(turn) }));
}

const between = (one: number, other: number) => Math.abs(Math.atan2(Math.sin(one - other), Math.cos(one - other)));

describe("those who fall in a battle", () => {
  it.each([["people", PERSON], ["those with one fall only", DOG], ["those who drop where they stand", HOUND]])("lie clear of each other on one spot, each its own way: %s", (_, body) => {
    for (const band of ["mob", "company", "guards"]) {
      const down = [1, 2, 3].map((number) => fallen(`${band}-f${number}`));
      const falls = fallsOf(down, body);
      const lie = falls.map((fall) => groundOf(fall, body));
      for (const [index, one] of falls.entries())
        for (const [other, fall] of falls.entries()) {
          if (index <= other) continue;
          const under = lie[index]!.filter((spot) => lie[other]!.some((taken) => Math.hypot(spot.x - taken.x, spot.z - taken.z) < 0.3));
          expect(under.length / lie[index]!.length, `${band} ${other}, ${index}`).toBeLessThan(0.5);
          expect(one.clip !== fall.clip || between(one.turn, fall.turn) > 0.5, `${band} ${other}, ${index}`).toBe(true);
        }
    }
  });

  it("each fall another way where there is one, side by side too", () => {
    for (const second of [{}, { at: { x: 11.65, z: 10 } }]) {
      const [one, other] = fallsOf([fallen("mob-f1"), fallen("mob-f2", second)]);
      expect(other!.clip).not.toBe(one!.clip);
    }
  });

  it("don't all fall alike when they are far apart, nor quite the same way round", () => {
    const falls = Array.from({ length: 12 }, (_, index) => fallsOf([fallen(`mob-f${index}`)])[0]!);
    expect(new Set(falls.map(({ clip }) => clip)).size).toBeGreaterThan(2);
    expect(new Set(falls.map(({ turn }) => turn)).size).toBe(falls.length);
  });

  it("don't fall over whoever struck them down, nor into a wall", () => {
    const ground = { at: { x: 10, z: 7.2 }, width: 20, depth: 4.4, turn: 0 };
    const wall: Obstacle = { footprint: ground, footing: ground, height: 3, cover: "heavy" };
    for (let index = 0; index < 12; index += 1) {
      const id = `mob-f${index}`;
      expect(between(headOf(fallsOf([fallen(id)])[0]!), 0)).toBeGreaterThan(0.2);
      expect(Math.cos(headOf(fallsOf([fallen(id)], PERSON, { obstacles: [wall] })[0]!))).toBeGreaterThan(-0.5);
    }
  });

  it("don't fall over what they came for, which lies there or has dropped beside them", () => {
    for (let index = 0; index < 12; index += 1) {
      for (const beside of [{ x: 0, z: 1.2 }, { x: 1.04, z: 0.6 }, { x: 1.04, z: -0.6 }, { x: 0, z: -1.2 }]) {
        const [fall] = fallsOf([fallen(`mob-f${index}`)], PERSON, { things: [{ x: 10 + beside.x, z: 10 + beside.z }] });
        for (const { x, z } of groundOf(fall!, PERSON)) expect(Math.hypot(x - beside.x, z - beside.z)).toBeGreaterThan(0.4);
      }
    }
  });

  it("fall along the stairs they stood on, laid on their slope, and mind nobody on the floor above or below", () => {
    const { board, at } = housed({}, TALL_HOUSE);
    const [flight] = board.stairs;
    const onStairs = { ...at(0, 2), y: STOREY / 2 };
    for (let index = 0; index < 8; index += 1) {
      const [fall] = fallsOf([fallen(`mob-f${index}`, { at: onStairs })], PERSON, board);
      expect(Math.abs(fall!.rise.x)).toBeCloseTo(STOREY / flight!.depth);
      // No more of them than feet and a head hangs over the edge.
      const beside = groundOf(fall!, PERSON).filter(({ x, z }) => !covers(flight!, { x: onStairs.x + x, z: onStairs.z + z }));
      expect(beside.length).toBeLessThan(3);
    }
    const [low, high] = [fallen("mob-f1", { at: at(0.5, 0) }), fallen("mob-f2", { at: at(0.5, 0, 1) })];
    expect(fallsOf([low, high], PERSON, board)[1]).toEqual(fallsOf([high], PERSON, board)[0]);
    expect(fallsOf([low], PERSON, board)[0]!.rise).toEqual({ x: 0, z: 0 });
  });

  it("lie the same way when the battle is drawn anew, and stay as they lie when others fall or a body comes late", () => {
    const down = [1, 2, 3].map((number) => fallen(`mob-f${number}`));
    const together = fallsOf(down);
    const bodies = new FallenBodies();
    for (let number = 1; number <= down.length; number += 1) bodies.follow(down.slice(0, number), () => PERSON, OPEN);
    expect(down.map(({ id }) => bodies.fallOf(id))).toEqual(together);
    const late = new FallenBodies();
    late.follow(down, ({ id }) => (id === "mob-f1" ? null : PERSON), OPEN);
    expect(late.fallOf("mob-f2")).toBeUndefined();
    late.follow(down, () => PERSON, OPEN);
    expect(down.map(({ id }) => late.fallOf(id))).toEqual(together);
  });

  it("are passed over when they have no body, and forgotten once they stand again", () => {
    const [one, other] = [fallen("mob-f1"), fallen("mob-f2")];
    const bodies = new FallenBodies();
    bodies.follow([one, other], ({ id }) => (id === one.id ? undefined : PERSON), OPEN);
    expect(bodies.fallOf(one.id)).toBeUndefined();
    expect(bodies.fallOf(other.id)).toBeDefined();
    bodies.follow([], () => PERSON, OPEN);
    expect(bodies.fallOf(other.id)).toBeUndefined();
  });

  it("are thrown aside only where turning finds them no room, and never at whoever struck them down", () => {
    const [first, second] = fallsOf([fallen("h1"), fallen("h2")], HOUND) as [Fall, Fall];
    expect(first.thrown).toEqual({ x: 0, z: 0 });
    expect(Math.hypot(second.thrown.x, second.thrown.z)).toBeGreaterThan(0.5);
    expect(second.thrown.z).toBeLessThan(0.5);
    for (const { thrown } of fallsOf([fallen("mob-f1"), fallen("mob-f2")])) expect(thrown).toEqual({ x: 0, z: 0 });
  });

  it("lie another way round beside each other where they can fall one way only", () => {
    const [one, other] = fallsOf([fallen("h1"), fallen("h2", { at: { x: 12, z: 10 } })], HOUND) as [Fall, Fall];
    expect(between(one.turn, other.turn)).toBeGreaterThan(Math.PI / 4);
  });
});
