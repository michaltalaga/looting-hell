// How a grave is dug and filled in, spadeful by spadeful: what of the earth moves when. It draws nothing, and knows no model.

/** How long a spadeful takes, in seconds: as long as the moves `dig` and `shovel`, which are made for this (`pipeline/handling/graveside.py`). */
export const SPADEFUL = 2.6;
/** When in a spadeful the spade goes into the earth, when it is up with some of it, when it throws that, when it lands, and when it has settled there, from 0 to 1. */
const STROKE = { enters: 0.24, lifts: 0.38, throws: 0.62, lands: 0.76, settled: 0.88 } as const;
/** Of the lumps on one spade, each next one is so much later. */
const AFTER_EACH_OTHER = 0.03;
/** A lump on the spade, and as it flies, is so much of its size: it falls apart where it lands. */
const ON_THE_SPADE = 0.3;

/** How many spadefuls it takes to dig a hole; and to fill it to the brim, to heap a mound on that, and to set down what lies on it and round it. What marks it is fetched only after that (`onFoot/gravestones.ts`). */
const HOLE = 6;
const MOUND = 2;
const SETTING = 1.5;

/** How far the work at a grave has got, in spadefuls: at digging it, and at filling it in again. */
export interface GraveWork {
  readonly dug: number;
  readonly filled: number;
}

/** Ground nobody has dug yet, a grave that is open, and one that is filled in, with all that lies on it. */
export const UNTOUCHED: GraveWork = { dug: 0, filled: 0 };
export const OPEN: GraveWork = { dug: HOLE, filled: 0 };
export const FILLED: GraveWork = { dug: HOLE, filled: HOLE + MOUND + SETTING };

/** Whether earth covers whoever lies there. */
export const isCovered = ({ filled }: GraveWork): boolean => filled >= HOLE;
/** Whether only what lies on the grave is still to be set down: no more spadework. */
export const isHeaped = ({ filled }: GraveWork): boolean => filled >= HOLE + MOUND;
/** How far through a spadeful the work is, from 0 to 1. */
export const strokeOf = ({ dug, filled }: GraveWork): number => (dug < HOLE ? dug : filled) % 1;

/** Where a lump of earth may be: in the hole, on the spade, on the heap beside the grave, or on the mound over it. */
export type Spot = "hole" | "spade" | "heap" | "mound";

/** A lump of earth on its way: from where to where, how far it has come, from 0 to 1, whether it is thrown, and how much of its size it has; none of it while it is out of sight. */
export interface Lump {
  readonly from: Spot;
  readonly to: Spot;
  readonly gone: number;
  readonly flies: boolean;
  readonly size: number;
}

const within = (value: number): number => Math.min(1, Math.max(0, value));
const smooth = (share: number): number => share * share * (3 - 2 * share);
/** How far something has come from one moment to another, slowly at both ends. */
const between = (now: number, from: number, to: number): number => smooth(within((now - from) / (to - from)));

const resting = (at: Spot, size: number): Lump => ({ from: at, to: at, gone: 1, flies: false, size });

/** The `nth` of `all` the lumps that fill the hole, from its floor up. They are thrown in one after another, and dug out the other way round; on a hole already full, the lowest of them are seen again as they are thrown on the mound. */
export function lumpAt({ dug, filled }: GraveWork, nth: number, all: number): Lump {
  const each = all / HOLE;
  const late = (order: number) => (order % each) * AFTER_EACH_OTHER;
  if (dug < HOLE) {
    const order = all - 1 - nth;
    return dugOut(dug - Math.floor(order / each) - late(order));
  }
  const isSeenAgain = filled >= HOLE && nth < each * MOUND;
  return shovelled((isSeenAgain ? filled - HOLE : filled) - Math.floor(nth / each) - late(nth), isSeenAgain ? "mound" : "hole", isSeenAgain ? 0 : 1);
}

/** A lump so far into the spadeful that takes it out of the hole. */
function dugOut(stroke: number): Lump {
  const { enters, lifts, throws, lands } = STROKE;
  if (stroke < lifts) {
    const gone = between(stroke, enters, lifts);
    return { from: "hole", to: "spade", gone, flies: false, size: 1 + (ON_THE_SPADE - 1) * gone };
  }
  return stroke < lands ? { from: "spade", to: "heap", gone: within((stroke - throws) / (lands - throws)), flies: true, size: ON_THE_SPADE } : resting("heap", 0);
}

/** A lump so far into the spadeful that takes it off the heap, and `becomes` so large where it lands. */
function shovelled(stroke: number, to: Spot, becomes: 0 | 1): Lump {
  const { enters, lifts, throws, lands, settled } = STROKE;
  if (stroke < throws) return resting("spade", ON_THE_SPADE * between(stroke, enters, lifts));
  if (stroke < lands) return { from: "spade", to, gone: within((stroke - throws) / (lands - throws)), flies: true, size: ON_THE_SPADE };
  return resting(to, ON_THE_SPADE + (becomes - ON_THE_SPADE) * between(stroke, lands, settled));
}

/** How high the heap beside the grave is, from 0 to 1: a step for every spadeful. */
export function heapOf({ dug, filled }: GraveWork): number {
  const { enters, lifts, lands, settled } = STROKE;
  if (dug < HOLE) return stepsOf(dug, HOLE, lands, settled);
  return 1 - stepsOf(filled, HOLE + MOUND, enters, lifts);
}

/** How high the mound over the grave is, from 0 to 1. */
export const moundOf = ({ filled }: GraveWork): number => stepsOf(filled - HOLE, MOUND, STROKE.lands, 1);

/** How much of setting down what lies on the grave is done, from 0 to 1. */
export const settingOf = ({ filled }: GraveWork): number => within((filled - HOLE - MOUND) / SETTING);
/** How long that takes, in seconds. */
export const SETTING_TAKES = SETTING * SPADEFUL;

/** So many steps, each `from` one moment of its spadeful `to` another, as a share of all of them. */
function stepsOf(spadefuls: number, all: number, from: number, to: number): number {
  return Array.from({ length: all }, (_, nth) => between(spadefuls - nth, from, to)).reduce((sum, step) => sum + step, 0) / all;
}

/** How far the trodden rim round the hole is up, from 0 to 1: it rises as the hole is dug, and is lost under the mound. */
export const rimOf = ({ dug, filled }: GraveWork): number => between(dug, HOLE / 3, HOLE / 2) * (1 - between(filled, HOLE - 1, HOLE + 1));

/** How large what lies about the hole is, such as a clod, from 0 to 1, by whether it is among the first there, 0, or the last, 1: it comes as the hole is dug and is shovelled in with the rest. */
export function looseOf({ dug, filled }: GraveWork, turn: number): number {
  const at = (all: number) => 1 + turn * (all - 2);
  return between(dug, at(HOLE), at(HOLE) + STROKE.enters) * (1 - between(filled, at(HOLE + MOUND), at(HOLE + MOUND) + STROKE.enters));
}

/** How much of the ground over the grave is gone, from its foot on, from 0 to 1: a strip for each lump of the topmost layer, `strips` of them and `all` the lumps, once it is dug out. It closes again under the mound. */
export function holeOf(work: GraveWork, strips: number, all: number): number {
  if (isHeaped(work)) return 0;
  if (work.dug >= HOLE) return 1;
  return Array.from({ length: strips }, (_, strip) => lumpAt(work, all - 1 - strip, all)).filter(({ from, gone }) => from !== "hole" || gone > 0).length / strips;
}
