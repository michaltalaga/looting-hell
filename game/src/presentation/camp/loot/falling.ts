/** Whatever is thrown to somebody is on its way for so long, in seconds. */
export const FALLS = 0.4;
/** What has come to lie somewhere hops once, for so long, in seconds, this high, in metres. */
const HOPS = 0.3;
const HOP = 0.05;

/** How high something is over where it came to rest, so many seconds after it did. */
export function hop(seconds: number): number {
  const share = seconds / HOPS;
  return share > 0 && share < 1 ? HOP * 4 * share * (1 - share) : 0;
}

/** A repeatable share from 0 to 1 for a seed. */
export function chance(seed: number): number {
  const wild = Math.sin(seed * 127.1 + 311.7) * 43_758.5453;
  return wild - Math.floor(wild);
}
