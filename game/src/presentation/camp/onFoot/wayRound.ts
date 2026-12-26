import { apart, distanceTo } from "../../battle/room/lines";
import type { GroundPoint } from "../road/ground";
import { RoomToSpare, SQUARE } from "./roomToSpare";
import type { Obstacle } from "./roomToSpare";

export { apart, distanceTo };
export type { Obstacle };

/** Whoever sets off from nearer to an obstacle than one may come, or ends there, may come this much of that near to it. */
const LEEWAY = 0.95;
/** Whoever has the room keeps this much further off things than they must, in metres: going right past one is as bad as a way so many times as long. */
const KEEPS_OFF = 0.2;
const CLOSE_BY = 1.5;
/** No square may lie right in the middle of a narrow gap, so one short by no more than this, in metres, still leads through it: as bad as a way so many times as long, but better than going all the way round. */
const GRAIN = 0.4 * SQUARE;
const TIGHT = 4;
/** Going through something is as bad as a way so many times as long, and so many times longer again for each metre one is deep in it. */
const THROUGH = 30;
const DEEPER = 100;
/** The ground is looked at only so many metres round where somebody goes from and to, and this share of how far that is, unless the best way there may lead further out. */
const LOOKS_ROUND = { least: 3, share: 0.25 } as const;
/** A straight way is taken where it is no worse than one with corners by more than so many metres. */
const HARDLY_WORSE = 0.15;

/**
 * The shortest way from one place to another that goes through nothing; where there is no such way, the one that goes through
 * the least: the places to pass, the last of them the goal. Asked for `more`, it keeps off everything by so many metres more than one must.
 */
export function waysRound(from: GroundPoint, to: GroundPoint, obstacles: readonly Obstacle[]): (more: number) => readonly GroundPoint[] {
  const around = obstacles.map((obstacle) => ({ ...obstacle, clear: Math.min(obstacle.clear, LEEWAY * distanceTo(obstacle, from), LEEWAY * distanceTo(obstacle, to)) }));
  const round = LOOKS_ROUND.least + LOOKS_ROUND.share * apart(from, to);
  const near = new RoomToSpare([from, to], around, round);
  const enough = leadingOut(from, to, round);
  let all: RoomToSpare | null = null;
  return (more) => {
    const toll: Toll = (spare) => tollOf(spare - more);
    const wayOn = (ground: RoomToSpare) => ({ ground, ...shortest(ground, toll, ground.squareOf(from), ground.squareOf(to)) });
    let way = wayOn(near);
    if (way.long > enough) way = wayOn(all ??= new RoomToSpare([from, to], around));
    const { ground, squares } = way;
    return straightened(ground, toll, [from, ...squares.slice(1, -1).map((square) => ground.middleOf(square)), to]);
  };
}

/** How long any way is, going from square to square, that leads further out than so many metres round both of its ends: a shorter one can't be bettered out there. */
function leadingOut(from: GroundPoint, to: GroundPoint, round: number): number {
  const [across, along] = [Math.abs(to.x - from.x), Math.abs(to.z - from.z)];
  return Math.min(bySquares(across + 2 * round, along), bySquares(across, along + 2 * round));
}

/** How far it is by squares, going straight or from corner to corner. */
const bySquares = (across: number, along: number): number => Math.max(across, along) + (Math.SQRT2 - 1) * Math.min(across, along);

/** How many metres of open ground a metre is as bad as where one has so much room to spare. */
type Toll = (spare: number) => number;

function tollOf(spare: number): number {
  if (spare >= KEEPS_OFF) return 1;
  if (spare >= 0) return 1 + (CLOSE_BY - 1) * (1 - spare / KEEPS_OFF);
  return spare >= -GRAIN ? TIGHT : THROUGH - DEEPER * spare;
}

/** The squares on the best way from one to another, and how many metres of open ground it is as bad as. Of those reached, the most promising are gone on from first (A*); they wait sorted by how good a way through them can be, to the nearest square. */
function shortest(ground: RoomToSpare, toll: Toll, start: number, goal: number): { readonly squares: readonly number[]; readonly long: number } {
  const { columns, rows } = ground;
  const [goalColumn, goalRow] = [goal % columns, Math.floor(goal / columns)];
  const gone = new Float32Array(columns * rows).fill(Infinity);
  const before = new Int32Array(columns * rows);
  const done = new Uint8Array(columns * rows);
  const waiting: number[][] = [];
  const reach = (square: number, after: number, far: number): void => {
    if (far >= (gone[square] as number)) return;
    gone[square] = far;
    before[square] = after;
    const promise = Math.floor(far + Math.hypot((square % columns) - goalColumn, Math.floor(square / columns) - goalRow));
    (waiting[promise] ??= []).push(square);
  };
  reach(start, start, 0);
  for (let promise = 0; promise < waiting.length && !done[goal]; promise += 1) {
    for (let at = waiting[promise]?.pop(); at !== undefined; at = waiting[promise]?.pop()) {
      if (done[at]) continue;
      done[at] = 1;
      const [column, row] = [at % columns, Math.floor(at / columns)];
      for (const { across, along, long } of NEXT) {
        if (column + across < 0 || column + across >= columns || row + along < 0 || row + along >= rows) continue;
        const next = at + along * columns + across;
        reach(next, at, (gone[at] as number) + long * toll(ground.in(next)));
      }
    }
  }
  const way = [goal];
  while (way[0] !== start) way.unshift(before[way[0] as number] as number);
  return { squares: way, long: (gone[goal] as number) * SQUARE };
}

/** From a square to those round it, and how far that is, in squares. */
const NEXT = [-1, 0, 1].flatMap((along) => [-1, 0, 1].map((across) => ({ across, along, long: Math.hypot(across, along) }))).filter(({ long }) => long > 0);

/** The same way with no more corners than it needs. */
function straightened(ground: RoomToSpare, toll: Toll, way: readonly GroundPoint[]): readonly GroundPoint[] {
  const tolls = way.map((to, index) => tollAlong(ground, toll, way[index - 1] ?? to, to));
  const kept: GroundPoint[] = [];
  let at = 0;
  while (at < way.length - 1) {
    const from = way[at] as GroundPoint;
    let most = tolls.slice(at + 1).reduce((sum, each) => sum + each, 0) + HARDLY_WORSE;
    let next = way.length - 1;
    while (next > at + 1 && tollAlong(ground, toll, from, way[next] as GroundPoint, most) > most) {
      most -= tolls[next] as number;
      next -= 1;
    }
    kept.push(way[next] as GroundPoint);
    at = next;
  }
  return kept;
}

/** How many metres of open ground a straight way is as bad as; no longer looked at once it is more than `most`. */
function tollAlong(ground: RoomToSpare, toll: Toll, from: GroundPoint, to: GroundPoint, most = Infinity): number {
  const long = apart(from, to);
  const looks = Math.max(1, Math.ceil(long / (SQUARE / 2)));
  let sum = 0;
  for (let look = 0; look < looks && sum <= most; look += 1) {
    const share = (look + 0.5) / looks;
    sum += (long / looks) * toll(ground.at(from.x + (to.x - from.x) * share, from.z + (to.z - from.z) * share));
  }
  return sum;
}
