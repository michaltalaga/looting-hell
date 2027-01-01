import type { Cemetery } from "../road/cemetery";
import { roundRoom } from "../../battle/room/room";
import type { Room } from "../../battle/room/room";
import type { GroundPoint, Standing } from "../road/ground";
import { besideOf, wayOf } from "../road/ground";
import { BRIDGE, fromStream, STREAM } from "../road/roadPlan";
import type { Obstacle } from "./wayRound";

/** Whoever walks past a thing leaves this much between it and their middle, in metres. */
const PASSES = 0.3;
/** A bed reaches this far to its head and its foot and to either side of its middle, and as high, with whoever lies there, in metres. Its sides are lines so wide, thin enough to leave it its corners. */
const BED = { long: 1.02, wide: 0.49, high: 0.75, side: 0.13 } as const;
/** A thing's room is a line along it, which stops short of its ends by this share of half its width: its corners stand out no further then than one keeps from it. */
const SHORT_OF_ENDS = 0.6;
/** How near the middle of the stream one may walk, in metres: to the top of its banks. */
const NEAR_STREAM = STREAM.halfWidth + STREAM.bank * 0.6;
/** Where the stream's bends are followed, in metres to the side of the bridge. */
const STREAM_BENDS = [BRIDGE.half + NEAR_STREAM, 12, 16, 20, 25, 30, 38, 45, 70] as const;

/** How near one may walk to a fence, to the line along a grave's middle, to the earth heaped along the left of an open one, and to a side of the cemetery's gate, in metres. */
const NEAR = { fence: 0.4, grave: 0.62, heap: 0.42, gate: 0.5 } as const;
/** How high the earth beside an open grave is, in metres. */
const HEAPED = 0.5;
/** How far a grave's middle line reaches to its foot and its head; to its foot less far once it is filled, as the mound ends before that and the bare earth may be trodden on. While it is open, the heap is so far to its left, and reaches so far either way, a little further to the foot than the hole. Along its right, while it is open, a low bank of earth lies so far from its middle and so far to either side of there. */
const GRAVE = { foot: 0.75, mound: 0.4, head: 0.85, heap: { x: 0.8, half: 0.85 }, bank: { x: 0.4, half: 0.27 } } as const;
/** The gate's sides, this far from its middle and this long either way, and its open door, by the middle of that. */
const GATE = { side: 1.35, reach: 1.45, door: { x: 0.63, out: 0.76 } } as const;

/** The room a bed takes. */
export function bedRoom(bed: Standing): Room {
  const alongIt = (x: number, reach: number) => {
    const [from, to] = [reach - BED.long, BED.long - reach].map((out) => besideOf(bed, { x, out, turn: 0 })) as [Standing, Standing];
    return roundRoom(reach, BED.high).map((slice) => ({ ...slice, from, to }));
  };
  const inside = BED.wide - BED.side;
  return [...alongIt(-inside, BED.side), ...alongIt(0, inside - BED.side), ...alongIt(inside, BED.side)];
}

/** The room a thing takes on the ground, known from the corners of what it is made of; none while it has none. */
export function thingOf(corners: readonly GroundPoint[], { turn }: Pick<Standing, "turn">): readonly Obstacle[] {
  if (corners.length === 0) return [];
  const ahead = wayOf(turn);
  const [long, wide] = [ahead, { x: -ahead.z, z: ahead.x }].map((way) => {
    const reaches = corners.map(({ x, z }) => x * way.x + z * way.z);
    const [least, most] = [Math.min(...reaches), Math.max(...reaches)];
    return { way, middle: (least + most) / 2, half: (most - least) / 2 };
  }).toSorted((one, other) => other.half - one.half) as [Extent, Extent];
  const reach = long.half - Math.min(long.half, wide.half * SHORT_OF_ENDS);
  const at = (along: number) => ({ x: long.way.x * along + wide.way.x * wide.middle, z: long.way.z * along + wide.way.z * wide.middle });
  return [{ from: at(long.middle - reach), to: at(long.middle + reach), clear: wide.half + PASSES }];
}

/** A line beside a thing, from one distance ahead of its front to another. */
const lineBy = (thing: Standing, x: number, out: number, to: number, clear: number): Obstacle => ({ from: besideOf(thing, { x, out, turn: 0 }), to: besideOf(thing, { x, out: to, turn: 0 }), clear });

/** A grave, with whoever lies in it or without. `isHeaped`: once all the earth is back on it. */
export const graveAt = (grave: Standing, isHeaped = false): Obstacle => lineBy(grave, 0, isHeaped ? GRAVE.mound : GRAVE.foot, -GRAVE.head, NEAR.grave);
/** The earth thrown out of a grave that is still open. */
export const heapAt = (grave: Standing): Obstacle => lineBy(grave, -GRAVE.heap.x, GRAVE.heap.half, -GRAVE.heap.half, NEAR.heap);
/** The room that a grave takes from when it is dug, with its heap. */
export const digRoom = (grave: Standing): Room => [graveAt(grave), heapAt(grave)].flatMap(({ from, to, clear }) => roundRoom(clear - PASSES, HEAPED).map((slice) => ({ ...slice, from, to })));
/** The same with the bank on its other side, which somebody on their own steps over, but nobody is carried across. */
export function openRoom(grave: Standing): Room {
  const { from, to } = lineBy(grave, GRAVE.bank.x, GRAVE.foot, -GRAVE.head, 0);
  return [...digRoom(grave), ...roundRoom(GRAVE.bank.half, HEAPED).map((slice) => ({ ...slice, from, to }))];
}

/** The cemetery's fence, and its gate, which lets one through in the middle, past its open door; none where the dead lie without. */
export function theFence({ walls, hasGate, entrance }: Pick<Cemetery, "walls" | "hasGate" | "entrance">): readonly Obstacle[] {
  if (!hasGate) return [];
  const { side, reach, door } = GATE;
  return [
    ...walls.map(({ from, to }) => ({ from, to, clear: NEAR.fence })),
    ...[-side, side].map((x) => lineBy(entrance, x, reach, -reach, NEAR.gate)),
    lineBy(entrance, door.x, door.out, door.out, NEAR.gate),
  ];
}

/** How far something reaches one way over the ground, in metres. */
interface Extent {
  readonly way: GroundPoint;
  readonly middle: number;
  readonly half: number;
}

/** The stream, which only the bridge leads over, however far one goes along it, and the bridge's walls. */
export function theStream(): readonly Obstacle[] {
  const bankAt = (x: number): GroundPoint => ({ x, z: -fromStream({ x, z: 0 }) });
  return [1, -1].flatMap((side) => {
    const wall = (z: number) => ({ x: side * BRIDGE.half, z });
    return [
      { from: wall(STREAM.z - BRIDGE.long / 2), to: wall(STREAM.z + BRIDGE.long / 2), clear: BRIDGE.wall + PASSES },
      ...STREAM_BENDS.slice(1).map((x, index) => ({ from: bankAt(side * (STREAM_BENDS[index] ?? x)), to: bankAt(side * x), clear: NEAR_STREAM, isEndless: true })),
    ];
  });
}
