import type { Spot } from "../../../space/spot";
import type { PenSpot } from "./penWay";

/** How fast the pen goes, in the picture's points a second: drawing, and lifted above the paper. */
const PACE = { drawing: 2600, lifted: 5200 } as const;
/** The least and the most a drawing takes, in seconds: the pen goes slower or faster for it. */
const TAKES = { least: 3, most: 5.5 } as const;
/** How far round its tip the pen draws what is there, in points: finer lines beside a line come with it. */
const TIP = 12;

/** A spot on the pen's way and when it is there, in seconds from the beginning. */
export interface TimedSpot extends PenSpot {
  readonly at: number;
}

/** When the pen is where on its way. */
export function timed(way: readonly PenSpot[]): readonly TimedSpot[] {
  let at = 0;
  const spots = way.map((spot, index) => {
    const before = way[index - 1];
    if (before) at += Math.hypot(spot.x - before.x, spot.y - before.y) / (spot.lifted ? PACE.lifted : PACE.drawing);
    return { ...spot, at };
  });
  const scale = Math.min(TAKES.most, Math.max(TAKES.least, at)) / (at || 1);
  return spots.map((spot) => ({ ...spot, at: spot.at * scale }));
}

/** When the pen gets to each point of the picture, in seconds; infinite for what it never comes near. */
export function whenInked(way: readonly TimedSpot[], width: number, height: number): Float32Array {
  const when = new Float32Array(width * height).fill(Number.POSITIVE_INFINITY);
  for (const [index, to] of way.entries()) {
    const from = to.lifted ? to : (way[index - 1] ?? to);
    const [across, down] = [to.x - from.x, to.y - from.y];
    const square = across ** 2 + down ** 2 || 1;
    for (let y = Math.max(0, Math.floor(Math.min(from.y, to.y) - TIP)); y <= Math.min(height - 1, Math.max(from.y, to.y) + TIP); y += 1) {
      for (let x = Math.max(0, Math.floor(Math.min(from.x, to.x) - TIP)); x <= Math.min(width - 1, Math.max(from.x, to.x) + TIP); x += 1) {
        const share = Math.min(1, Math.max(0, ((x - from.x) * across + (y - from.y) * down) / square));
        if ((x - from.x - share * across) ** 2 + (y - from.y - share * down) ** 2 > TIP ** 2) continue;
        const here = from.at + share * (to.at - from.at);
        const at = y * width + x;
        if (here < (when[at] as number)) when[at] = here;
      }
    }
  }
  return when;
}

/** Where the pen is after so many seconds, and whether it is lifted there; null before it has begun and once it is done. */
export function penAt(way: readonly TimedSpot[], seconds: number): (Spot & { readonly lifted: boolean }) | null {
  const next = way.findIndex(({ at }) => at >= seconds);
  const [to, from] = [way[next], way[next - 1] ?? way[next]];
  if (seconds < 0 || !to || !from) return null;
  const share = to.at > from.at ? (seconds - from.at) / (to.at - from.at) : 1;
  return { x: from.x + share * (to.x - from.x), y: from.y + share * (to.y - from.y), lifted: to.lifted && share < 1 };
}
