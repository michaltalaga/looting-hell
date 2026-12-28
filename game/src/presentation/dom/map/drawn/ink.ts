import type { Picture } from "../../../picture";

/** Where a picture is this much darker than what lies round it, of 255, a line begins, and from the second on it is all ink. */
const DARKER = { from: 4, full: 30 } as const;
/** How far round a point is looked at to tell a line from what it is drawn on, in the picture's points. */
const ROUND = 8;

/** The lines of a painted picture, as its painter drew them before the colours: how much ink there is in each point, from 0 to 1. A dark mass is its outline and what shows within it. */
export function inkOf({ width, height, pixels }: Picture): Float32Array {
  const light = new Float32Array(width * height);
  for (let at = 0; at < light.length; at += 1) light[at] = 0.3 * (pixels[at * 4] as number) + 0.59 * (pixels[at * 4 + 1] as number) + 0.11 * (pixels[at * 4 + 2] as number);
  const round = meanRound(light, width, height, ROUND);
  return light.map((own, at) => Math.min(1, Math.max(0, ((round[at] as number) - own - DARKER.from) / (DARKER.full - DARKER.from))));
}

/** The mean of what lies up to so far round each value of a field, along and down; at its edges, of what there is. */
export function meanRound(field: Float32Array, width: number, height: number, far: number): Float32Array {
  return meanAlong(meanAlong(field, { lines: height, long: width, line: width, step: 1 }, far), { lines: width, long: height, line: 1, step: width }, far);
}

/** How a field is gone through: so many lines, each so long, how far apart two lines are and two values on one. */
interface Lines {
  readonly lines: number;
  readonly long: number;
  readonly line: number;
  readonly step: number;
}

function meanAlong(field: Float32Array, { lines, long, line, step }: Lines, far: number): Float32Array {
  const made = new Float32Array(field.length);
  for (let each = 0; each < lines; each += 1) {
    const start = each * line;
    let sum = 0;
    let count = 0;
    for (let ahead = 0; ahead < long + far; ahead += 1) {
      if (ahead < long) {
        sum += field[start + ahead * step] as number;
        count += 1;
      }
      const gone = ahead - 2 * far - 1;
      if (gone >= 0) {
        sum -= field[start + gone * step] as number;
        count -= 1;
      }
      const middle = ahead - far;
      if (middle >= 0) made[start + middle * step] = sum / count;
    }
  }
  return made;
}
