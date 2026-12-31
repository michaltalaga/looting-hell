import type { Standing } from "../../../road/ground";
import { besideOf } from "../../../road/ground";

/** Whoever steps up to somebody stands so far off, or a step more, as near as their arms and what is between them let them, in metres, and no further round to either side than this, in degrees. */
const UP_TO = { nearest: 0.6, step: 0.05, steps: 24, ways: [0, 15, -15] } as const;

/** Where one may stand to speak with somebody there, the nearest first. */
export function upTo(at: Standing): readonly Standing[] {
  return Array.from({ length: UP_TO.steps }, (_, step) => UP_TO.ways.map((way) => besideOf({ ...at, turn: at.turn + way }, { x: 0, out: UP_TO.nearest + step * UP_TO.step, turn: 180 }))).flat();
}
