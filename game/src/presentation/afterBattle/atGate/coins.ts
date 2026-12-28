import { within } from "../../../domain/shares";
import type { FigureEngine, Stuff, Surface } from "../../engine/figureEngine";
import { LooseThing } from "../../figures/looseThing";
import { Quaternion } from "../../space/quaternion";
import { Vector3 } from "../../space/vector3";
import { chance, FALLS, hop, restIn } from "./chestRoom";

/** A coin, larger than life so that it is seen, and how many corners its rim has. */
const COIN = { across: 0.08, thick: 0.014, corners: 14 } as const;
const GOLD: Stuff = { colour: [0.95, 0.6, 0.16], glow: [0.16, 0.08, 0.01], metal: 0.85, rough: 0.34 };
/** So much gold falls as one coin, but never fewer of them at once than this, nor more, or nothing would be seen of a small sum, and too much of a large one. */
const WORTH = 5;
const COINS = { fewest: 5, most: 40 } as const;
/** The coins of one handful fall one after another over so long, in seconds. */
const TRICKLES = 0.4;
/** Coins on their way to the chest fly up this much for each metre they have to go, in metres. */
const ARCH = 0.3;

/** Gold that goes into the chest: how much, since when, and where from, which is asked for until it falls. */
export interface Pour {
  readonly at: number;
  readonly funds: number;
  readonly from: () => Vector3 | null;
}

interface Falling {
  readonly at: number;
  readonly from: () => Vector3 | null;
  readonly to: Vector3;
  readonly seed: number;
}

/** The band's gold, coin by coin, on its way into the chest and heaped up there. */
export class Coins {
  private readonly coin: LooseThing;
  private falling: readonly Falling[] = [];
  private readonly letGoFrom = new Map<Falling, Vector3>();

  constructor(engine: Pick<FigureEngine, "made">) {
    this.coin = new LooseThing({ pieces: [engine.made("coin", coin(), GOLD)], corners: [] });
  }

  /** All that goes into the chest, in place of whatever did before; `chest`: the middle of its foot. */
  pour(pours: readonly Pour[], chest: Vector3): void {
    this.letGoFrom.clear();
    let fallen = 0;
    this.falling = pours.toSorted((one, other) => one.at - other.at).flatMap(({ at, funds, from }) => {
      const many = funds > 0 ? Math.round(Math.max(COINS.fewest, Math.min(COINS.most, funds / WORTH))) : 0;
      return Array.from({ length: many }, (_, one) => {
        const seed = fallen++;
        return { at: at + (one / many) * TRICKLES, from, to: chest.add(restIn(seed, { x: 2 * chance(seed) - 1, z: 2 * chance(seed + 0.5) - 1 })), seed };
      });
    });
  }

  /** Puts all of it into the picture as it is at a time. */
  draw(now: number): void {
    for (const each of this.falling) if (now >= each.at) this.drawOne(each, now - each.at);
  }

  private drawOne(each: Falling, gone: number): void {
    const { to, seed } = each;
    const from = this.letGoFrom.get(each) ?? each.from() ?? to;
    this.letGoFrom.set(each, from);
    const share = within(gone / FALLS);
    const { x, z } = Vector3.Lerp(from, to, share);
    const y = from.y + (to.y - from.y) * share * share + ARCH * Math.hypot(to.x - from.x, to.z - from.z) * 4 * share * (1 - share) + hop(gone - FALLS);
    const wobbles = (of: number) => (chance(seed + of) - 0.5) * 0.7;
    this.coin.add(new Vector3(x, y, z), Quaternion.RotationYawPitchRoll(seed * 2.4, (1 - share) * 9 + wobbles(7), (1 - share) * 7 + wobbles(13)));
  }
}

/** A coin lying flat about the middle of the world: two faces and a rim. */
function coin(): Surface {
  const [half, high] = [COIN.across / 2, COIN.thick / 2];
  const corners: number[] = [];
  const normals: number[] = [];
  const faces: number[] = [];
  const add = (corner: readonly number[], normal: readonly number[]) => {
    corners.push(...corner);
    normals.push(...normal);
    return corners.length / 3 - 1;
  };
  const rim = Array.from({ length: COIN.corners }, (_, index) => {
    const angle = (index / COIN.corners) * 2 * Math.PI;
    const [x, z] = [Math.cos(angle), Math.sin(angle)];
    const at = (side: number, normal: readonly number[]) => add([x * half, side * high, z * half], normal);
    return { top: at(1, [0, 1, 0]), foot: at(-1, [0, -1, 0]), upper: at(1, [x, 0, z]), lower: at(-1, [x, 0, z]) };
  });
  const middles = { top: add([0, high, 0], [0, 1, 0]), foot: add([0, -high, 0], [0, -1, 0]) };
  rim.forEach((one, index) => {
    const next = rim[(index + 1) % rim.length] as typeof one;
    faces.push(middles.top, next.top, one.top, middles.foot, one.foot, next.foot);
    faces.push(one.upper, next.upper, next.lower, one.upper, next.lower, one.lower);
  });
  return { corners, normals, faces };
}
