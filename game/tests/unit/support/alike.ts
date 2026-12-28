import type { Place } from "../../../src/presentation/space/matrix";
import type { Spot } from "../../../src/presentation/space/vector3";

/** How far off something may be and still be there, as a computer's sums aren't exact: in metres. */
const NEAR = 1e-6;

/** Whether two spots are the same one. */
export const isThere = (one: Spot, other: Spot, near = NEAR): boolean => Math.abs(one.x - other.x) <= near && Math.abs(one.y - other.y) <= near && Math.abs(one.z - other.z) <= near;

/** Whether something placed so has been made so small that nothing of it is seen. */
export const isGone = ({ m }: Place): boolean => [0, 1, 2, 4, 5, 6, 8, 9, 10].every((at) => m[at] === 0);
