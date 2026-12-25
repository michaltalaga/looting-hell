import type { GroundPoint, Standing } from "../road/ground";
import { besideOf, wayOf } from "../road/ground";
import { BRIDGE, fromStream, STREAM } from "../road/roadPlan";
import type { Obstacle } from "./wayRound";

/** Whoever walks past a thing leaves this much between it and their middle, in metres. */
const PASSES = 0.3;
/** How near the middle of somebody in their place one may walk, in metres. */
const NEAR_SOMEBODY = 0.5;
/** A line this far to either end of a bed's middle, and how near to it one may walk, in metres. */
const BED = { reach: 0.85, clear: 0.68 } as const;
/** A thing's room is a line along it, which stops short of its ends by this share of half its width: its corners stand out no further then than one keeps from it. */
const SHORT_OF_ENDS = 0.6;
/** How near the middle of the stream one may walk, in metres: to the top of its banks. */
const NEAR_STREAM = STREAM.halfWidth + STREAM.bank * 0.6;
/** Where the stream's bends are followed, in metres to the side of the bridge. */
const STREAM_BENDS = [BRIDGE.half + NEAR_STREAM, 12, 20, 30, 45, 70] as const;

/** Somebody in their place. */
export const somebodyAt = (at: GroundPoint): Obstacle => ({ from: at, to: at, clear: NEAR_SOMEBODY });

export const bedAt = (bed: Standing): Obstacle => ({ from: besideOf(bed, { x: 0, out: -BED.reach, turn: 0 }), to: besideOf(bed, { x: 0, out: BED.reach, turn: 0 }), clear: BED.clear });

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

/** How far something reaches one way over the ground, in metres. */
interface Extent {
  readonly way: GroundPoint;
  readonly middle: number;
  readonly half: number;
}

/** The stream, which only the bridge leads over, and the bridge's walls. */
export function theStream(): readonly Obstacle[] {
  const bankAt = (x: number): GroundPoint => ({ x, z: -fromStream({ x, z: 0 }) });
  return [1, -1].flatMap((side) => {
    const wall = (z: number) => ({ x: side * BRIDGE.half, z });
    return [
      { from: wall(STREAM.z - BRIDGE.long / 2), to: wall(STREAM.z + BRIDGE.long / 2), clear: BRIDGE.wall + PASSES },
      ...STREAM_BENDS.slice(1).map((x, index) => ({ from: bankAt(side * (STREAM_BENDS[index] ?? x)), to: bankAt(side * x), clear: NEAR_STREAM })),
    ];
  });
}
