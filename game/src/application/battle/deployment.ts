import type { Area, Point } from "../../domain/battle/point";

/** Metres between fighters set up side by side, and between fighters sent somewhere together. */
const SPACING = 1.2;

/** Where a side's nth fighter sets up in its strip: rows filled from the middle of the strip outward. */
export function deploymentSpot(area: Area, index: number): Point {
  const across = Math.max(1, Math.floor((area.x1 - area.x0) / SPACING));
  const along = Math.max(1, Math.floor((area.z1 - area.z0) / SPACING));
  const slot = index % (across * along);
  const column = slot % across;
  const step = Math.floor(slot / across);
  const middle = Math.floor((along - 1) / 2);
  const row = middle + (step % 2 === 0 ? step / 2 : -(step + 1) / 2);
  const wrapped = ((row % along) + along) % along;
  return { x: area.x0 + ((column + 0.5) * (area.x1 - area.x0)) / across, z: area.z0 + ((wrapped + 0.5) * (area.z1 - area.z0)) / along };
}

/** Where the nth of several fighters sent to one spot goes: a square block centred on the spot. */
export function formationSpot(at: Point, index: number, count: number): Point {
  const side = Math.ceil(Math.sqrt(count));
  const column = index % side;
  const row = Math.floor(index / side);
  return { x: at.x + (column - (side - 1) / 2) * SPACING, z: at.z + (row - (side - 1) / 2) * SPACING };
}
