import { eased, shareOf, within } from "../../../../domain/shares";
import type { Direction, Way } from "../../campMoments";
import type { Stood, Triple } from "./pieces";

/** The room a piece takes where it belongs, on its model's axes, and which way is outward from the building there, flat along the ground. */
export interface PieceRoom {
  readonly low: Triple;
  readonly high: Triple;
  readonly out: readonly [number, number];
}

/** How far a piece is off from where it belongs: sized and tipped over about a point, then moved. */
export interface Pose {
  readonly about: Triple;
  readonly size: Triple;
  /** How far over it leans outward, in radians. */
  readonly tip: number;
  readonly by: Triple;
}

/** Where a piece is when so much of its way is behind it, from 0 to 1. */
type Moving = (done: number, room: PieceRoom) => Pose;

/** How a piece gets to its place, and how it leaves it when the building is torn down; how long each takes, in seconds; and when on the way it strikes something, as a share of it. */
interface Motion {
  readonly up: Moving;
  readonly down: Moving;
  readonly seconds: { readonly up: number; readonly down: number };
  readonly strikes: { readonly up: number; readonly down: number };
  /** It strikes the ground on its way up too, as it comes out of it or lies on it: others strike what they are put on. Whatever falls strikes the ground. */
  readonly fromTheGround?: true;
}

/** A piece comes into sight over this share of its way up, and goes out of it over as much at the end of its way down. */
const IN_SIGHT = 0.18;
/** How far a post leans before it is stood up: all but flat on the ground, in radians. */
const LYING = 1.45;
/** A post swings this far past upright before it stands. */
const OVERSHOOT = 1.1;
/** From how high beams are let down and small things set down, and from how far off boards are brought, in metres. */
const OVER = { beam: 1.7, thing: 0.5, board: 0.75 } as const;
/** A board is brought up to its place, then driven home by two blows of a hammer: from when to when, as shares of its way, and how far off it is then, in metres. */
const DRIVEN = [{ from: 0, to: 0.45, off: 0.14 }, { from: 0.57, to: 0.65, off: 0.05 }, { from: 0.77, to: 0.85, off: 0 }] as const;
/** How far a stone shakes as it moves, in metres, and how many times on its way. */
const SHAKE = { far: 0.02, times: 9 } as const;
/** Cloth lying on the ground: how high it still is, and how much wider than it hangs. */
const HEAP = { high: 0.04, wide: 1.2 } as const;
/** What falls strikes the ground at this share of its way, thrown this far outward, in metres, and tipped over by so much, in radians; it then sinks into the mud by so much, in metres. */
const FALL = { ends: 0.55, out: 0.7, tip: 1.1, sinks: 0.5 } as const;

const STILL: Triple = [0, 0, 0];
const WHOLE: Triple = [1, 1, 1];

/** Quickly at first, then ever slower. */
const slowing = (done: number) => 1 - (1 - done) ** 3;
/** A little past the end, and back. */
const swinging = (done: number) => 1 + (OVERSHOOT + 1) * (done - 1) ** 3 + OVERSHOOT * (done - 1) ** 2;

const middleOf = ({ low, high }: PieceRoom): Triple => [(low[0] + high[0]) / 2, (low[1] + high[1]) / 2, (low[2] + high[2]) / 2];
const footOf = (room: PieceRoom): Triple => [middleOf(room)[0], room.low[1], middleOf(room)[2]];
const headOf = (room: PieceRoom): Triple => [middleOf(room)[0], room.high[1], middleOf(room)[2]];
const evenly = (size: number): Triple => [size, size, size];
const appearing = (done: number) => evenly(within(done / IN_SIGHT));

/** Up out of the ground, shaking. */
const outOfTheGround: Moving = (done, room) => ({
  about: STILL,
  size: WHOLE,
  tip: 0,
  by: [Math.sin(done * SHAKE.times * Math.PI * 2) * SHAKE.far * (1 - done), -room.high[1] * (1 - eased(done)), 0],
});

/** From lying on the ground to standing. */
const stoodUp: Moving = (done, room) => ({ about: footOf(room), size: appearing(done), tip: LYING * (1 - swinging(done)), by: STILL });

/** Straight down into its place, ever faster. */
const letDownFrom = (over: number): Moving => (done, room) => ({ about: middleOf(room), size: appearing(done), tip: 0, by: [0, over * (1 - done * done), 0] });

/** From outside up to its place, and driven home. */
const knockedOn: Moving = (done, room) => {
  const far = DRIVEN.reduce<number>((at, { from, to, off }) => at + (off - at) * shareOf(done, from, to), OVER.board);
  return { about: middleOf(room), size: appearing(done), tip: 0, by: [room.out[0] * far, far / 2, room.out[1] * far] };
};

/** From a heap on the ground to its full height. */
const hauledUp: Moving = (done, room) => {
  const up = eased(done);
  const wide = 1 + (HEAP.wide - 1) * (1 - up);
  const [x, , z] = middleOf(room);
  return { about: [x, 0, z], size: [wide * within(done / IN_SIGHT), HEAP.high + (1 - HEAP.high) * up, wide * within(done / IN_SIGHT)], tip: 0, by: STILL };
};

/** Ever higher from its foot. */
const growingUp: Moving = (done, room) => ({ about: footOf(room), size: [1, done, 1], tip: 0, by: STILL });

/** Down from its top. */
const unrolled: Moving = (done, room) => ({ about: headOf(room), size: [1, slowing(done), 1], tip: 0, by: STILL });

/** Flaring up from its foot. */
const flaringUp: Moving = (done, room) => ({ about: footOf(room), size: evenly(swinging(done)), tip: 0, by: STILL });

/** How far down into the mud what fell has sunk by now, in metres. */
const sunkBy = (done: number) => FALL.sinks * shareOf(done, FALL.ends, 1) ** 2;
/** How much of its fall is behind what falls. */
const fallen = (done: number) => within(done / FALL.ends) ** 2;

/** Down to the ground, tumbling outward, and into the mud. */
const tumbling: Moving = (done, room) => {
  const fall = fallen(done);
  return { about: middleOf(room), size: evenly(within((1 - done) / IN_SIGHT)), tip: FALL.tip * fall, by: [room.out[0] * FALL.out * fall, -Math.max(0, room.low[1]) * fall - sunkBy(done), room.out[1] * FALL.out * fall] };
};

/** Over to the ground about its foot, down to it if that is high up, and into the mud. */
const toppling: Moving = (done, room) => ({ about: footOf(room), size: evenly(within((1 - done) / IN_SIGHT)), tip: LYING * fallen(done), by: [0, -Math.max(0, room.low[1]) * fallen(done) - sunkBy(done), 0] });

/** The way up, backwards. */
const undoing = (up: Moving): Moving => (done, room) => up(1 - done, room);

const collapsing: Moving = (done, room) => {
  const { size, ...pose } = hauledUp(1 - fallen(done), room);
  const left = within((1 - done) / IN_SIGHT);
  return { ...pose, size: [size[0] * left, size[1], size[2] * left] };
};

const MOTIONS: Readonly<Record<Way, Motion>> = {
  heap: { up: growingUp, down: undoing(growingUp), seconds: { up: 6.5, down: 6.5 }, strikes: { up: 0.05, down: 0.05 } },
  rise: { up: outOfTheGround, down: undoing(outOfTheGround), seconds: { up: 1.3, down: 1 }, strikes: { up: 0.1, down: 0.1 }, fromTheGround: true },
  line: { up: growingUp, down: undoing(growingUp), seconds: { up: 2.2, down: 1 }, strikes: { up: 1, down: 1 } },
  stand: { up: stoodUp, down: toppling, seconds: { up: 0.8, down: 1 }, strikes: { up: 0.85, down: FALL.ends } },
  lower: { up: letDownFrom(OVER.beam), down: tumbling, seconds: { up: 0.45, down: 1 }, strikes: { up: 1, down: FALL.ends } },
  knock: { up: knockedOn, down: tumbling, seconds: { up: 0.6, down: 0.9 }, strikes: { up: DRIVEN[1].to, down: FALL.ends } },
  hoist: { up: hauledUp, down: collapsing, seconds: { up: 1.6, down: 1 }, strikes: { up: 0.2, down: FALL.ends }, fromTheGround: true },
  unroll: { up: unrolled, down: tumbling, seconds: { up: 0.7, down: 1 }, strikes: { up: 0.5, down: FALL.ends } },
  set: { up: letDownFrom(OVER.thing), down: tumbling, seconds: { up: 0.4, down: 0.8 }, strikes: { up: 1, down: FALL.ends } },
  kindle: { up: flaringUp, down: undoing(flaringUp), seconds: { up: 0.6, down: 0.4 }, strikes: { up: 0.3, down: 0.3 } },
};

/** Where a piece going that way is when it is there this much of the way, from 0, not there, to 1, in its place. */
export function poseOf(way: Way, direction: Direction, there: number, room: PieceRoom): Pose {
  return MOTIONS[way][direction](direction === "up" ? there : 1 - there, room);
}

/** How long a piece takes to get to its place, or out of it, in seconds. */
export function secondsOf(way: Way, direction: Direction): number {
  return MOTIONS[way].seconds[direction];
}

/** How much of its way a piece going that way is there when it strikes the ground or the building. */
export function strikesAt(way: Way, direction: Direction): number {
  const { strikes } = MOTIONS[way];
  return direction === "up" ? strikes.up : 1 - strikes.down;
}

/** Whether it strikes the ground then, rather than the building where it is put. */
export function strikesGround(way: Way, direction: Direction): boolean {
  return direction === "down" || MOTIONS[way].fromTheGround === true;
}

/** Between where a piece stood at the level below and where it stands now. */
export function glided(there: number, { by, size }: Pick<Stood, "by" | "size">, room: PieceRoom): Pose {
  const left = 1 - eased(there);
  return { about: middleOf(room), size: evenly(1 + (size - 1) * left), tip: 0, by: [by[0] * left, by[1] * left, by[2] * left] };
}
