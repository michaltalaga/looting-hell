import type { Hand } from "./hands";
import type { WaySpot } from "./wayOver";

/** A spot on a tool's way and when it is there, in seconds from the beginning. */
export interface TimedSpot extends WaySpot {
  readonly at: number;
}

/** When a tool is where on its way. */
export function timed(way: readonly WaySpot[], { pace, takes }: Pick<Hand, "pace" | "takes">): readonly TimedSpot[] {
  let at = 0;
  const spots = way.map((spot, index) => {
    const before = way[index - 1];
    if (before) at += Math.hypot(spot.x - before.x, spot.y - before.y) / (spot.lifted ? pace.lifted : pace.down);
    return { ...spot, at };
  });
  const scale = Math.min(takes.most, Math.max(takes.least, at)) / (at || 1);
  return spots.map((spot) => ({ ...spot, at: spot.at * scale }));
}

/** When a tool gets to each point of a picture, in seconds; infinite for what it never comes near. */
export function whenReached(way: readonly TimedSpot[], width: number, height: number, tipAt: Hand["tip"]): Float32Array {
  const when = new Float32Array(width * height).fill(Number.POSITIVE_INFINITY);
  const tips = Float32Array.from(when, (_, at) => tipAt(at % width, Math.floor(at / width)));
  const widest = tips.reduce((most, tip) => Math.max(most, tip), 0);
  for (const [index, to] of way.entries()) {
    const from = to.lifted ? to : (way[index - 1] ?? to);
    const [across, down] = [to.x - from.x, to.y - from.y];
    const square = across ** 2 + down ** 2 || 1;
    const [left, right] = [Math.max(0, Math.floor(Math.min(from.x, to.x) - widest)), Math.min(width - 1, Math.max(from.x, to.x) + widest)];
    const [top, foot] = [Math.max(0, Math.floor(Math.min(from.y, to.y) - widest)), Math.min(height - 1, Math.max(from.y, to.y) + widest)];
    for (let y = top; y <= foot; y += 1) {
      for (let x = left; x <= right; x += 1) {
        const at = y * width + x;
        const share = Math.min(1, Math.max(0, ((x - from.x) * across + (y - from.y) * down) / square));
        if ((x - from.x - share * across) ** 2 + (y - from.y - share * down) ** 2 > (tips[at] as number) ** 2) continue;
        const here = from.at + share * (to.at - from.at);
        if (here < (when[at] as number)) when[at] = here;
      }
    }
  }
  return when;
}

/** Where a tool is after so many seconds, and whether it is lifted there; null before it has begun and once it is done. */
export function spotAt(way: readonly TimedSpot[], seconds: number): WaySpot | null {
  const next = way.findIndex(({ at }) => at >= seconds);
  const [to, from] = [way[next], way[next - 1] ?? way[next]];
  if (seconds < 0 || !to || !from) return null;
  const share = to.at > from.at ? (seconds - from.at) / (to.at - from.at) : 1;
  return { x: from.x + share * (to.x - from.x), y: from.y + share * (to.y - from.y), lifted: to.lifted && share < 1 };
}
