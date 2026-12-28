/** A number kept between two others. */
export const between = (value: number, least: number, most: number): number => Math.min(most, Math.max(least, value));

/** A share kept between nothing and all of it: from 0 to 1. */
export const within = (share: number): number => between(share, 0, 1);

/** How far a value has come on the way from one to another, from 0 to 1; of no way at all, all of it once it is there. */
export const shareOf = (value: number, from: number, to: number): number => (to === from ? Number(value >= to) : within((value - from) / (to - from)));

/** From 0 to 1 with no corner at either end: slow to set off and slow to stop. */
export function eased(share: number): number {
  const held = within(share);
  return held * held * (3 - 2 * held);
}
