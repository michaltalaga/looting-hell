import type { Point } from "../../../domain/battle/point";
import type { BakedBody } from "./bakedBody";

/** Joints within one square of this size count as one spot, in metres, so that a hand's many weigh no more than a hip. */
const SQUARE = 0.25;
const NUMBERS_A_ROW = 3;

/** The spots of ground a body lies on once a clip has played to its end, seen from where it stood, facing +Z: under its joints, clothes and all it holds left out. */
export function lyingSpots({ clips, joints }: BakedBody, clip: string): readonly Point[] {
  const row = clips.get(clip)?.end;
  if (row === undefined) return [];
  const spots = new Map<string, Point>();
  for (const joint of joints) {
    const [x = 0, , z = 0] = joint.subarray(row * NUMBERS_A_ROW, (row + 1) * NUMBERS_A_ROW);
    const square = `${Math.round(x / SQUARE)} ${Math.round(z / SQUARE)}`;
    if (!spots.has(square)) spots.set(square, { x, z });
  }
  return [...spots.values()];
}
