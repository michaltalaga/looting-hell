import { Vector3 } from "../../space/vector3";

/** The room in the chest, from the middle of its foot: how far to each side, how high its floor is and how high it may be filled, in metres. */
const INSIDE = { x: 0.44, z: 0.26, floor: 0.26, brim: 0.5 } as const;
/** How much a hundred coins raise the heap in it, and how much higher that is in its middle than at its edge, in metres. */
const HUNDRED_RAISE = 0.17;
const HEAPED = 0.07;
/** Whatever falls into the chest does so for this long, and then hops, in seconds, this high, in metres. */
export const FALLS = 0.4;
const HOPS = 0.3;
const HOP = 0.05;

/** Where something comes to rest on the heap that so many coins make, from the middle of the chest's foot: `x` and `z` from -1 to 1 across it. */
export function restIn(coins: number, { x, z }: { readonly x: number; readonly z: number }): Vector3 {
  const high = Math.min(INSIDE.brim, INSIDE.floor + (coins / 100) * HUNDRED_RAISE + HEAPED * (1 - Math.max(Math.abs(x), Math.abs(z))) * Math.min(1, coins / 50));
  return new Vector3(x * INSIDE.x, high, z * INSIDE.z);
}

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
