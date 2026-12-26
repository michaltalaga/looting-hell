import type { Placed } from "../babylon/footwork";
import { distanceTo, linesApart } from "./lines";
import type { Line, Spot } from "./lines";

/** What somebody or something is made of at one height: a line, and how far round it that reaches, in metres. */
export interface Slice extends Line {
  /** Which of the bands of height it is in, counted from the ground. */
  readonly band: number;
  readonly reach: number;
}

/**
 * The room somebody or something takes: a slice for every band of height it is in, and for each thing it is made of that
 * stands out, such as what a fighter holds. Two that share a band are in each other where their slices meet; an arm
 * stretched out over a chest isn't in it.
 */
export type Room = readonly Slice[];

/** How high a band is, in metres. */
export const BAND = 0.25;
/** Points are looked at from this many sides to find the ones furthest out. */
const SIDES = 24;
/** A slice's line is tried along this many ways, and short of the ends of what it covers by these shares of half its width. */
const WAYS = 12;
const SHORT_BY = [0, 0.4, 0.7, 1, 1.3] as const;

/** The room that points take, three numbers each: across, up and along. They stand close together, so each band has some of its own. */
export function roomOf(points: ArrayLike<number>): Room {
  const outside = new Outside();
  for (let at = 0; at < points.length; at += 3) outside.add(points[at] as number, points[at + 1] as number, points[at + 2] as number);
  return outside.room;
}

/** The room that things made of flat faces take, however large those are: each by its corners, three numbers each, and which three of them every face goes by. */
export function roomOfFaces(things: readonly { readonly corners: ArrayLike<number>; readonly faces: ArrayLike<number> }[]): Room {
  const outside = new Outside();
  for (const { corners, faces } of things) {
    const corner = (at: number) => [0, 1, 2].map((axis) => corners[(faces[at] as number) * 3 + axis]) as [number, number, number];
    for (let at = 0; at < faces.length; at += 1) outside.addEdge(corner(at), corner(at % 3 === 2 ? at - 2 : at + 1));
  }
  return outside.room;
}

/** Somebody round, so wide to every side and so high, in metres: for whoever can't be measured. */
export const roundRoom = (reach: number, high: number): Room => Array.from({ length: Math.ceil(high / BAND) }, (_, band) => ({ band, from: MIDDLE, to: MIDDLE, reach }));

/** A room where whoever takes it is put down: its own axes are across them and ahead of them. */
export function roomAt(room: Room, at: Placed): Room {
  const [across, ahead] = [Math.cos(at.heading), Math.sin(at.heading)];
  const put = ({ x, z }: Spot): Spot => ({ x: at.x + x * across + z * ahead, z: at.z - x * ahead + z * across });
  return room.map(({ band, from, to, reach }) => ({ band, from: put(from), to: from === to ? put(from) : put(to), reach }));
}

/** The room somebody takes as they turn all the way round on the spot, swaying so far out of it, in metres. */
export const turning = (room: Room, sways = 0): Room => [...Map.groupBy(room, ({ band }) => band)].map(([band, slices]) => ({ band, from: MIDDLE, to: MIDDLE, reach: reachOf(slices) + sways }));

/** How much is free between two rooms, in metres; less than 0 where they are in each other, and no end of it where one is over the other. */
export function between(one: Room, other: Room): number {
  let least = Infinity;
  for (const a of one) {
    for (const b of other) if (a.band === b.band) least = Math.min(least, linesApart(a, b) - a.reach - b.reach);
  }
  return least;
}

/** How far a room reaches from the middle of whoever takes it, whichever way they turn. */
export const reachOf = (room: Room): number => room.reduce((most, { from, to, reach }) => Math.max(most, Math.hypot(from.x, from.z) + reach, Math.hypot(to.x, to.z) + reach), 0);

/** How far a room reaches to either side of whoever takes it, band by band: what passes anything as they walk ahead. */
export function sidesOf(room: Room): ReadonlyMap<number, number> {
  const sides = new Map<number, number>();
  for (const { band, from, to, reach } of room) sides.set(band, Math.max(sides.get(band) ?? 0, Math.max(Math.abs(from.x), Math.abs(to.x)) + reach));
  return sides;
}

const MIDDLE: Spot = { x: 0, z: 0 };

/** The ways one looks from, each one metre long. */
const LOOKS: readonly Spot[] = Array.from({ length: SIDES }, (_, index) => ({ x: Math.cos((index / SIDES) * 2 * Math.PI), z: Math.sin((index / SIDES) * 2 * Math.PI) }));

/** The points furthest out on every side in each band of height, of all it is given. */
class Outside {
  private readonly bands = new Map<number, Furthest>();

  get room(): Room {
    return [...this.bands].map(([band, { spots }]) => ({ band, ...tightest(spots) }));
  }

  add(x: number, y: number, z: number): void {
    this.at(Math.max(0, Math.floor(y / BAND))).add(x, z);
  }

  /** Takes in an edge from end to end, with where it goes from one band into the next. */
  addEdge(from: readonly [number, number, number], to: readonly [number, number, number]): void {
    this.add(...from);
    const [low, high] = from[1] < to[1] ? [from, to] : [to, from];
    for (let band = Math.floor(low[1] / BAND) + 1; band * BAND < high[1]; band += 1) {
      if (band < 0) continue;
      const share = (band * BAND - low[1]) / (high[1] - low[1]);
      const [x, z] = [low[0] + (high[0] - low[0]) * share, low[2] + (high[2] - low[2]) * share];
      this.at(band).add(x, z);
      this.at(Math.max(0, band - 1)).add(x, z);
    }
  }

  private at(band: number): Furthest {
    const found = this.bands.get(band) ?? new Furthest();
    this.bands.set(band, found);
    return found;
  }
}

/** Of all the points it is given, those furthest out on every side. */
class Furthest {
  private readonly far = new Float64Array(SIDES).fill(-Infinity);
  private readonly x = new Float64Array(SIDES);
  private readonly z = new Float64Array(SIDES);

  add(x: number, z: number): void {
    for (let index = 0; index < SIDES; index += 1) {
      const look = LOOKS[index] as Spot;
      const far = x * look.x + z * look.z;
      if (far <= (this.far[index] as number)) continue;
      this.far[index] = far;
      this.x[index] = x;
      this.z[index] = z;
    }
  }

  get spots(): readonly Spot[] {
    return LOOKS.map((_, index) => ({ x: this.x[index] as number, z: this.z[index] as number }));
  }
}

/** The line and reach round all of these spots that cover the least ground. */
function tightest(spots: readonly Spot[]): Omit<Slice, "band"> {
  let best: Omit<Slice, "band"> | null = null;
  let least = Infinity;
  for (let turn = 0; turn < WAYS; turn += 1) {
    const way = { x: Math.cos((turn / WAYS) * Math.PI), z: Math.sin((turn / WAYS) * Math.PI) };
    const along = extentOf(spots.map(({ x, z }) => x * way.x + z * way.z));
    const across = extentOf(spots.map(({ x, z }) => z * way.x - x * way.z));
    const on = (far: number): Spot => ({ x: way.x * far - way.z * across.middle, z: way.z * far + way.x * across.middle });
    for (const short of SHORT_BY) {
      const half = Math.max(0, along.half - across.half * short);
      const from = on(along.middle - half);
      const line = { from, to: half === 0 ? from : on(along.middle + half) };
      const reach = spots.reduce((most, spot) => Math.max(most, distanceTo(line, spot)), 0);
      const covers = Math.PI * reach * reach + 4 * half * reach;
      if (covers >= least) continue;
      least = covers;
      best = { ...line, reach };
    }
  }
  return best ?? { from: MIDDLE, to: MIDDLE, reach: 0 };
}

function extentOf(places: readonly number[]): { readonly middle: number; readonly half: number } {
  const [least, most] = [Math.min(...places), Math.max(...places)];
  return { middle: (least + most) / 2, half: (most - least) / 2 };
}
