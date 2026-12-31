import type { Point } from "../../../domain/battle/point";
import { heightOf } from "../../../domain/battle/point";
import type { Spot } from "../blood/spatter";
import type { BattleBearers, BattleComponents, BattleSystem } from "./components";

/** How far from the middle of a fighter their feet get, in metres, and how much higher or lower they may be than what they step in. */
const FEET_REACH = 0.3;
const AS_HIGH = 0.3;
/** How many prints feet leave until nothing is left on them, one every so many metres, each this far to its side of the way they go. */
const PRINTS = 12;
const EVERY = 0.52;
const TO_THE_SIDE = 0.12;
/** The first print's length and width, in metres; the last one is this share of it. */
const PRINT = { length: 0.23, width: 0.095 };
const LAST_ONE = 0.5;
/** Somebody who has gone further than this between two pictures, in metres, was put there and didn't walk. */
const PUT_THERE = 1.5;
/** Prints that lie on the board at most: the oldest are the first to go. */
const MOST_PRINTS = 400;

/** Their way is looked at in pieces no longer than this, in metres, however much of it there is between two pictures. */
const PIECE = 0.2;

/** Where somebody was, how far they have gone since their last print, and whether that was the left foot's. */
interface Way {
  readonly at: Point;
  readonly gone: number;
  readonly isLeft: boolean;
}

/** Has whoever walks through blood get it on their feet and leave prints for some steps after, smaller with each. A print stains nobody else. */
export class BloodyFeet implements BattleSystem {
  private readonly ways = new Map<string, Way>();
  private left: readonly Spot[] = [];

  /** The prints on the board, as spots of what they were left in. */
  get prints(): readonly Spot[] {
    return this.left;
  }

  /** All prints are gone, and nothing is on anybody's feet, as when the battle goes back to an earlier moment. */
  clean(bearers: BattleBearers): void {
    this.left = [];
    this.ways.clear();
    for (const { bearer } of bearers.bearing("treads")) bearers.put(bearer.id, "bloodyFeet", null);
  }

  follow(bearers: BattleBearers): void {
    const walkers = bearers.bearing("treads");
    const here = new Set(walkers.map(({ bearer }) => bearer.id));
    for (const id of this.ways.keys()) if (!here.has(id)) this.ways.delete(id);
    const moved = walkers.filter(({ bearer: { id }, says: { at } }) => !this.isStill(id, at));
    const stains = moved.length > 0 ? bearers.bearing("stains").map(({ says }) => says) : [];
    for (const { bearer: { id }, says: { at } } of moved) this.walk(id, at, stains, bearers);
  }

  /** Whether somebody is where they were; whoever wasn't there, or was put elsewhere, begins there. */
  private isStill(id: string, at: Point): boolean {
    const before = this.ways.get(id);
    const step = before ? apart(before.at, at) : Infinity;
    if (!before || step > PUT_THERE) this.ways.set(id, { at, gone: 0, isLeft: before?.isLeft ?? false });
    return step === 0 || step > PUT_THERE;
  }

  private walk(id: string, to: Point, stains: readonly BattleComponents["stains"][], bearers: BattleBearers): void {
    const from = this.ways.get(id);
    if (!from) return;
    const [step, turn] = [apart(from.at, to), Math.atan2(to.x - from.at.x, to.z - from.at.z)];
    const isLevel = heightOf(from.at) === heightOf(to);
    const pieces = Math.ceil(step / PIECE);
    let { gone, isLeft } = from;
    for (let piece = 1; piece <= pieces; piece += 1) {
      const share = piece / pieces;
      const at = { ...to, x: from.at.x + (to.x - from.at.x) * share, z: from.at.z + (to.z - from.at.z) * share };
      const underfoot = stains.find((stain) => isIn(stain, at));
      if (underfoot) bearers.put(id, "bloodyFeet", { of: underfoot.of, prints: PRINTS });
      gone += step / pieces;
      const bloody = bearers.givenTo(id, "bloodyFeet");
      if (!bloody || gone < EVERY) continue;
      // On stairs a print would stick out of the steps.
      if (isLevel) this.left = [...this.left, printOf(bloody, at, turn, isLeft ? 1 : -1)].slice(-MOST_PRINTS);
      bearers.put(id, "bloodyFeet", bloody.prints > 1 ? { ...bloody, prints: bloody.prints - 1 } : null);
      [gone, isLeft] = [0, !isLeft];
    }
    this.ways.set(id, { at: to, gone, isLeft });
  }
}

const apart = (one: Point, other: Point): number => Math.hypot(one.x - other.x, one.z - other.z);

const isIn = ({ at, wide }: BattleComponents["stains"], foot: Point): boolean => Math.abs(heightOf(at) - heightOf(foot)) < AS_HIGH && apart(at, foot) < FEET_REACH + wide / 2;

/** A print on this side of somebody who goes this way: 1 is their right. */
function printOf({ of, prints }: BattleComponents["bloodyFeet"], at: Point, turn: number, side: number): Spot {
  const size = LAST_ONE + (1 - LAST_ONE) * (prints / PRINTS);
  return { x: at.x + Math.cos(turn) * TO_THE_SIDE * side, y: heightOf(at), z: at.z - Math.sin(turn) * TO_THE_SIDE * side, width: PRINT.width * size, length: PRINT.length * size, turn, of };
}
