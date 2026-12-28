import { describe, expect, it } from "vitest";
import type { Board } from "../../../../../src/domain/battle/board";
import { STOREY } from "../../../../../src/domain/battle/storeys";
import type { ModelPiece } from "../../../../../src/presentation/battle/babylon/modelPieces";
import type { Pulled } from "../../../../../src/presentation/battle/babylon/shots/bowstring";
import { Bowstring } from "../../../../../src/presentation/battle/babylon/shots/bowstring";
import type { Flight } from "../../../../../src/presentation/battle/babylon/shots/flights";
import { Flights } from "../../../../../src/presentation/battle/babylon/shots/flights";
import type { Loosed } from "../../../../../src/presentation/battle/babylon/shots/loosed";
import { mouthOf } from "../../../../../src/presentation/battle/babylon/shots/loosed";
import type { Puff } from "../../../../../src/presentation/battle/babylon/shots/powder";
import { Powder } from "../../../../../src/presentation/battle/babylon/shots/powder";
import { Matrix, spotIn } from "../../../../../src/presentation/space/matrix";
import { Vector3 } from "../../../../../src/presentation/space/vector3";
import { isThere } from "../../../support/alike";
import { obstacleOn } from "../../../support/battleFixtures";
import { housed, TALL_HOUSE } from "../../../support/houses";

const NORTH = new Vector3(0, 0, 1);
const FRAME = 1 / 60;
const middleOf = (puffs: readonly Puff[]) => puffs.reduce((sum, { at }) => sum.add(at), Vector3.Zero()).scale(1 / puffs.length);

describe("where a shot leaves a weapon", () => {
  it("is the middle of the end that points at the target, wherever the weapon is held", () => {
    const barrel = [new Vector3(-0.1, 0, 0), new Vector3(0.1, 0, 0), new Vector3(-0.1, 1, 0), new Vector3(0.1, 1, 0)];
    const held = Matrix.RotationAxis(Vector3.Right(), Math.PI / 2).multiply(Matrix.Translation(3, 1.5, 2));
    const mouth = mouthOf([{ corners: barrel, placed: held }], NORTH)!;
    expect(isThere(mouth, new Vector3(3, 1.5, 3))).toBe(true);
    expect(mouthOf([], NORTH)).toBeNull();
  });
});

describe("a gun's fire and smoke", () => {
  const FROM = new Vector3(4, 1.5, 4);
  const shot = (missile: Loosed["missile"]): Loosed => ({ missile, from: FROM, way: NORTH });
  const fired = (...missiles: readonly Loosed["missile"][]) => {
    const powder = new Powder();
    powder.fire(missiles.map(shot));
    return powder;
  };

  it("come out of a gun alone", () => {
    expect(fired("arrow", "bolt").puffs).toEqual([]);
    expect(fired("ball").puffs.length).toBeGreaterThan(0);
  });

  it("flash ahead of the muzzle, and leave a cloud that spreads, thins and is gone", () => {
    const powder = fired("ball");
    powder.step(FRAME);
    const flames = powder.puffs.filter(({ heat }) => heat > 0);
    expect(flames.length).toBeGreaterThan(0);
    expect(middleOf(flames).z).toBeGreaterThan(FROM.z);
    powder.step(0.5);
    const young = powder.puffs;
    expect(young.every(({ heat }) => heat === 0)).toBe(true);
    expect(middleOf(young).z).toBeGreaterThan(FROM.z);
    powder.step(0.7);
    const widest = (puffs: readonly Puff[]) => Math.max(...puffs.map(({ width }) => width));
    const thickest = (puffs: readonly Puff[]) => Math.max(...puffs.map(({ thick }) => thick));
    expect(widest(powder.puffs)).toBeGreaterThan(widest(young));
    expect(thickest(powder.puffs)).toBeLessThan(thickest(young));
    powder.step(10);
    expect(powder.puffs).toEqual([]);
  });

  it("are gone at once when they are cleared", () => {
    const powder = fired("ball", "ball");
    powder.clear();
    expect(powder.puffs).toEqual([]);
  });
});

describe("an arrow on its way", () => {
  type Ground = Pick<Board, "obstacles" | "floors" | "stairs">;
  const BOARD: Ground = { obstacles: [], floors: [], stairs: [] };
  const [LEAVES, LANDS] = [2, 3];
  const LONG = 0.8;
  const TAIL = new Vector3(5, 1.5, 5);
  const flight = (more: Partial<Flight> = {}): Flight => ({
    shooterId: "a",
    part: { model: "arrow.glb", bone: "socket_hand_l", fit: null, loaded: true },
    tail: TAIL,
    head: TAIL.add(NORTH.scale(LONG)),
    target: new Vector3(5, 1.2, 20),
    leavesAt: LEAVES,
    landsAt: LANDS,
    ...more,
  });
  const loosedOn = (board: Ground, ...flights: readonly Flight[]) => {
    const all = new Flights();
    all.at(0, board);
    for (const each of flights) all.loose(each);
    return all;
  };
  const loosed = (...flights: readonly Flight[]) => loosedOn(BOARD, ...flights);
  /** Where an arrow's tail and head are: it is made pointing up from its tail. */
  const endsAt = (flights: Flights, time: number, board: Ground = BOARD) => flights.at(time, board).map(({ placed }) => [0, LONG].map((up) => spotIn(new Vector3(0, up, 0), placed)) as [Vector3, Vector3]);

  it("leaves with its head where it was, flies in an arc with its head first, and hits as the blow lands", () => {
    const flights = loosed(flight());
    const at = (time: number) => endsAt(flights, time)[0]!;
    expect(isThere(at(LEAVES)[1], flight().head)).toBe(true);
    expect(isThere(at(LANDS)[1], flight().target)).toBe(true);
    const [tail, head] = at((LEAVES + LANDS) / 2);
    expect(head.z).toBeGreaterThan(tail.z);
    expect(head.y).toBeGreaterThan((flight().head.y + flight().target.y) / 2);
    expect(at(LEAVES + 0.1)[1].y - at(LEAVES + 0.1)[0].y).toBeGreaterThan(0);
    expect(at(LANDS - 0.1)[1].y - at(LANDS - 0.1)[0].y).toBeLessThan(0);
  });

  it("is gone into whom it wounds, while the others fly on", () => {
    const flights = loosed(flight(), flight({ shooterId: "b" }));
    flights.wounded("a");
    expect(endsAt(flights, LANDS)).toHaveLength(1);
  });

  it("springs off when it wounds nobody, and lies flat on the ground from then on", () => {
    const flights = loosed(flight());
    const [[tail, head], later] = [endsAt(flights, LANDS + 3)[0]!, endsAt(flights, LANDS + 60)[0]!];
    for (const end of [tail, head]) {
      expect(end.y).toBeGreaterThan(0);
      expect(end.y).toBeLessThan(0.1);
    }
    expect(isThere(later[0], tail)).toBe(true);
    expect(Vector3.Distance(tail, flight().target)).toBeLessThan(3);
  });

  it("comes down on the floor it flew over, not through it", () => {
    const { board, at } = housed({}, TALL_HOUSE);
    const { x, z } = at(0.5, 0);
    for (const level of [1, 0, -1]) {
      const over = (height: number, back: number) => new Vector3(x, level * STOREY + height, z - back);
      const flights = loosedOn(board, flight({ tail: over(1.4, 2 + LONG), head: over(1.4, 2), target: over(1.2, 0) }));
      const [tail, head] = endsAt(flights, LANDS + 3, board)[0]!;
      for (const end of [tail, head]) {
        expect(end.y).toBeGreaterThan(level * STOREY);
        expect(end.y).toBeLessThan(level * STOREY + 0.1);
      }
    }
  });

  it("springs off no further than a wall beside whom it missed", () => {
    const alley = { ...BOARD, obstacles: [obstacleOn({ x0: 4, z0: 15, x1: 4.3, z1: 25 }), obstacleOn({ x0: 5.7, z0: 15, x1: 6, z1: 25 })] };
    const misses = Array.from({ length: 20 }, (_, index) => flight({ leavesAt: LEAVES + index / 100 }));
    const strays = (ends: readonly (readonly Vector3[])[]) => ends.flat().filter(({ x }) => x < 4.3 || x > 5.7);
    expect(strays(endsAt(loosed(...misses), LANDS + 3)).length).toBeGreaterThan(0);
    const flights = loosedOn(alley, ...misses);
    for (const since of [0.2, 0.4, 0.6, 3]) expect(strays(endsAt(flights, LANDS + since, alley))).toEqual([]);
  });

  it("leaves a streak behind it as it flies, and none once it lies there", () => {
    const flights = loosed(flight());
    const half = (LEAVES + LANDS) / 2;
    const wake = flights.wakes(half);
    expect(wake.length).toBeGreaterThan(0);
    const { z } = endsAt(flights, half)[0]![0];
    for (const { at } of wake) expect(at.z).toBeLessThanOrEqual(z + 1e-6);
    expect(flights.wakes(LANDS + 1)).toEqual([]);
  });

  it("is on its own board alone", () => {
    const flights = loosed(flight());
    expect(endsAt(flights, LANDS)).toHaveLength(1);
    expect(endsAt(flights, LANDS, { ...BOARD })).toHaveLength(0);
  });
});

describe("a bow's string", () => {
  /** A bow standing up, its limbs bent back to a string behind them: each mesh with its middle where it turns. */
  const [ROOT, TIP] = [new Vector3(0, 0.1, 0), new Vector3(0, 0.8, -0.2)];
  const mirrored = ({ x, y, z }: Vector3) => new Vector3(x, -y, z);
  const mesh = (name: string, middle: Vector3, end: Vector3): ModelPiece => ({ name, local: Matrix.Translation(middle.x, middle.y, middle.z), corners: [middle, end] });
  const REST = new Vector3(0, 0, -0.2);
  const BOW = [mesh("grip", Vector3.Zero(), ROOT), mesh("limb-upper", ROOT, TIP), mesh("string-upper", TIP, REST), mesh("limb-lower", mirrored(ROOT), mirrored(TIP)), mesh("string-lower", mirrored(TIP), REST)];
  const [UPPER, LOWER] = [[1, 2], [3, 4]] as const;
  /** Where a mesh's middle and its far end get to. */
  const endsOf = (pulled: readonly Pulled[], index: number) => {
    const { corners, local } = BOW[index]!;
    return corners.map((corner) => spotIn(corner, Matrix.Invert(local).multiply(pulled[index]!.place))) as [Vector3, Vector3];
  };

  it("goes to the tail of the arrow on it, the limbs bending with it and the string as long as before", () => {
    const tail = new Vector3(0, 0, -0.5);
    const string = Bowstring.of(BOW)!;
    const pulled = string.pulledTo(tail);
    expect(pulled[0]).toEqual({ place: BOW[0]!.local, bend: 0 });
    for (const [side, [limb, half]] of [UPPER, LOWER].entries()) {
      const tip = string.limbs[side]!.limb.tipIn(pulled[limb]!.bend);
      const [tied, end] = endsOf(pulled, half);
      expect(isThere(tied, tip)).toBe(true);
      expect(isThere(end, tail)).toBe(true);
      expect(tip.z).toBeLessThan(TIP.z);
      expect(Math.abs(Vector3.Distance(tip, tail) - Vector3.Distance(TIP, REST))).toBeLessThan(0.005);
    }
  });

  it("bends the limbs further the further it is pulled, and springs back once it is let go", () => {
    const string = Bowstring.of(BOW)!;
    const bends = [0, 0.1, 0.2, 0.3].map((back) => string.pulledTo(REST.add(new Vector3(0, 0, -back)))[1]!.bend);
    expect(bends[0]).toBe(0);
    for (const [index, bend] of bends.entries()) if (index > 0) expect(bend).toBeGreaterThan(bends[index - 1]!);
    expect(string.pulledTo(null)[1]!.bend).toBe(0);
  });

  it("bends the whole of a limb that is a mesh for each of its colours", () => {
    const bent = Bowstring.of([...BOW, mesh("limb-upper", ROOT, TIP), mesh("limb-lower", mirrored(ROOT), mirrored(TIP))])!.pulledTo(new Vector3(0, 0, -0.5));
    expect(bent[5]!.bend).toBeGreaterThan(0);
    expect(bent[5]!.bend).toBe(bent[1]!.bend);
    expect(bent[6]!.bend).toBe(bent[3]!.bend);
  });

  it("is as made with nothing on it, or with an arrow that is still in the hand", () => {
    const string = Bowstring.of(BOW)!;
    for (const tail of [null, new Vector3(0.5, 0, -0.5), new Vector3(0, 0, 0.3)]) expect(string.pulledTo(tail)).toEqual(BOW.map(({ local }) => ({ place: local, bend: 0 })));
  });

  it("is a thing of bows alone", () => {
    expect(Bowstring.of([mesh("blade", Vector3.Zero(), TIP)])).toBeNull();
  });
});
