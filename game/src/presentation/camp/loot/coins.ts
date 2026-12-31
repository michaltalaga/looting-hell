import type { FigureEngine, Stuff, Surface } from "../../engine/figureEngine";
import { LooseThing } from "../../figures/looseThing";
import { Quaternion } from "../../space/quaternion";
import { Vector3 } from "../../space/vector3";
import { chance, FALLS } from "./falling";

/** A coin, larger than life so that it is seen, and how many corners its rim has. */
const COIN = { across: 0.08, thick: 0.014, corners: 14 } as const;
const GOLD: Stuff = { colour: [0.95, 0.6, 0.16], glow: [0.16, 0.08, 0.01], metal: 0.85, rough: 0.34 };
/** So much gold falls as one coin, but never fewer of them at once than this, nor more, or nothing would be seen of a small sum, and too much of a large one. */
const WORTH = 5;
const COINS = { fewest: 5, most: 40 } as const;
/** The coins of one handful fall one after another over so long, in seconds. */
const TRICKLES = 0.4;
/** Coins on their way fly up this much for each metre they have to go, in metres. */
const ARCH = 0.3;
/** Halfway they are as far apart as this, in metres. */
const STRAYS = 0.22;

/** Where something is now, as it is asked for; null while whoever has it isn't drawn. */
type Spot = () => Vector3 | null;

/** Gold that goes to somebody: how much, since when, where from, which is asked for until it falls, and into which hand. */
export interface Pour {
  readonly at: number;
  readonly funds: number;
  readonly from: Spot;
  readonly to: Spot;
}

interface Falling extends Omit<Pour, "funds"> {
  readonly seed: number;
}

/** The band's gold, coin by coin, on its way into somebody's hand, where it is gone. */
export class Coins {
  private readonly coin: LooseThing;
  private falling: readonly Falling[] = [];
  private readonly letGoFrom = new Map<Falling, Vector3>();

  constructor(engine: Pick<FigureEngine, "made">) {
    this.coin = new LooseThing({ pieces: [engine.made("coin", coin(), GOLD)], corners: [] });
  }

  /** All that goes to anybody, in place of whatever did before. */
  pour(pours: readonly Pour[]): void {
    this.letGoFrom.clear();
    this.falling = pours.flatMap(({ at, funds, from, to }) => {
      const many = funds > 0 ? Math.round(Math.max(COINS.fewest, Math.min(COINS.most, funds / WORTH))) : 0;
      return Array.from({ length: many }, (_, one) => ({ at: at + (one / many) * TRICKLES, from, to, seed: one }));
    });
  }

  /** Puts all of it into the picture as it is at a time. */
  draw(now: number): void {
    for (const each of this.falling) if (now >= each.at && now < each.at + FALLS) this.drawOne(each, (now - each.at) / FALLS);
  }

  private drawOne(each: Falling, share: number): void {
    const { seed } = each;
    const to = each.to();
    const from = this.letGoFrom.get(each) ?? each.from() ?? to;
    if (!from || !to) return;
    this.letGoFrom.set(each, from);
    const { x, y, z } = Vector3.Lerp(from, to, share);
    const over = ARCH * Math.hypot(to.x - from.x, to.z - from.z) * 4 * share * (1 - share);
    const strays = (of: number) => (chance(seed + of) - 0.5) * STRAYS * 4 * share * (1 - share);
    this.coin.add(new Vector3(x + strays(3), y + over + strays(7), z + strays(11)), Quaternion.RotationYawPitchRoll(seed * 2.4, share * 9, share * 7));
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
