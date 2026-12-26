/** A spot on the ground, in metres. */
export interface Spot {
  readonly x: number;
  readonly z: number;
}

/** A line on the ground; a spot where it ends as it begins. */
export interface Line {
  readonly from: Spot;
  readonly to: Spot;
}

export const apart = (a: Spot, b: Spot): number => longOf(a.x - b.x, a.z - b.z);

/** How far a spot is from a line. */
export function distanceTo({ from, to }: Line, spot: Spot): number {
  const long = (to.x - from.x) ** 2 + (to.z - from.z) ** 2;
  const share = long === 0 ? 0 : Math.min(1, Math.max(0, ((spot.x - from.x) * (to.x - from.x) + (spot.z - from.z) * (to.z - from.z)) / long));
  return longOf(spot.x - from.x - (to.x - from.x) * share, spot.z - from.z - (to.z - from.z) * share);
}

/** How near two lines come to each other. */
export function linesApart(one: Line, other: Line): number {
  const crosses = side(one, other.from) * side(one, other.to) < 0 && side(other, one.from) * side(other, one.to) < 0;
  return crosses ? 0 : Math.min(distanceTo(one, other.from), distanceTo(one, other.to), distanceTo(other, one.from), distanceTo(other, one.to));
}

/** `Math.hypot` takes several times as long, and ways are looked for by many thousands of these. */
const longOf = (x: number, z: number): number => Math.sqrt(x * x + z * z);

/** Which side of a line a spot is on. */
const side = ({ from, to }: Line, spot: Spot): number => (to.x - from.x) * (spot.z - from.z) - (to.z - from.z) * (spot.x - from.x);
