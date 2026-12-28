import { fraction } from "../../../battle/fraction";

/** How drops fly off a blow, in pixels and seconds: away from the striker, up, and down again as they fall. */
const FLIES = { away: [-60, 290], up: [40, 300], falls: 960, lasts: [0.35, 0.75] } as const;
/** A drop's thickness from its middle, in pixels, and how many times as long it is. */
const THICK = [1.7, 4.1] as const;
const LENGTH = 1.7;

/** A drop on its way: where it is from where the blow landed, which way it flies, and how large it is, half as long and half as thick. */
export interface FlyingDrop {
  readonly x: number;
  readonly y: number;
  readonly angle: number;
  readonly long: number;
  readonly thick: number;
  /** Which of the drops it is, as each has a colour of its own. */
  readonly index: number;
}

/** Where so many drops are this long after a blow that went to the right; those that are gone by then are left out. */
export function flyingDrops(count: number, seconds: number): readonly FlyingDrop[] {
  return Array.from({ length: count }, (_, index) => index).flatMap((index) => {
    const between = (what: number, [from, to]: readonly [number, number]) => from + (to - from) * fraction(index * 4 + what);
    if (seconds > between(0, FLIES.lasts)) return [];
    const away = between(1, FLIES.away);
    const down = -between(2, FLIES.up);
    const thick = between(3, THICK);
    return [{
      x: away * seconds,
      y: down * seconds + (FLIES.falls / 2) * seconds ** 2,
      angle: Math.atan2(down + FLIES.falls * seconds, away),
      long: thick * LENGTH,
      thick,
      index,
    }];
  });
}
