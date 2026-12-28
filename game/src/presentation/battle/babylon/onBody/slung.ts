import { Matrix, Vector3 } from "@babylonjs/core";
import { SOCKET_BACK } from "../../fighterFigure";
import { boxOf } from "./corners";
import type { StandingBody } from "./standing";
import { ARMS } from "./standing";

/** How high on whoever has it its middle is, as a share of how tall they are. */
const MIDDLE = 0.68;
/** How far a weapon leans to a side, in degrees: one longer than `long`, in metres, hardly, or it would sweep along the walls. */
const LEANS = { short: 38, long: 14 } as const;
const LONG = 1.1;
/** How deep it presses into what they wear, and how far to its sides it is held off by that, in metres. */
const PRESSED_IN = 0.01;
const BESIDE = 0.03;

/**
 * Where something held in a hand is while the hands are needed: across the back, flat against it, its grip over a shoulder where
 * that is taken hold of again, a long one upright. Each further one leans the other way and lies over what is there. Null for a
 * body with no back. `corners`: the weapon's own, as large as it is drawn; `beside`: those of what else is on the back.
 */
export function slungOn(body: StandingBody, corners: readonly Vector3[], beside: readonly Vector3[], index: number): Matrix | null {
  const bone = body.bone(SOCKET_BACK);
  if (!bone) return null;
  const { min, max } = boxOf(corners);
  const size = max.subtract(min);
  const isLong = size.y > LONG;
  const lean = ((isLong ? LEANS.long : LEANS.short) * Math.PI) / 180;
  const side = index % 2 === 0 ? 1 : -1;
  const along = new Vector3(side * Math.sin(lean), Math.cos(lean), 0).scaleInPlace(isLong ? 1 : -1);
  const out = new Vector3(0, 0, -1);
  // Mirrored, as whatever is held is on a body.
  const across = Vector3.Cross(out, along);
  const isFlatAlongZ = size.z <= size.x;
  const turn = Matrix.Identity();
  Matrix.FromXYZAxesToRef(isFlatAlongZ ? across : out, along, isFlatAlongZ ? out : across.scale(-1), turn);
  const placed = corners.map((corner) => Vector3.TransformNormal(corner, turn));
  const box = boxOf(placed);
  const middle = Vector3.TransformNormal(min.add(max).scaleInPlace(0.5), turn);
  const wide = Math.min(size.x, size.z) === size.z ? size.x : size.z;
  const at = { x: -middle.x, y: body.height * MIDDLE - middle.y };
  const isUnder = (spot: Vector3) => {
    const [x, y] = [spot.x, spot.y - body.height * MIDDLE];
    return Math.abs(x * across.x + y * across.y) <= wide / 2 + BESIDE && Math.abs(x * along.x + y * along.y) <= size.y / 2;
  };
  const back = [...body.flesh(ARMS), ...beside].filter(isUnder).reduce((furthest, { z }) => Math.min(furthest, z), 0);
  return turn.multiply(Matrix.Translation(at.x, at.y, back + PRESSED_IN - box.max.z)).multiply(Matrix.Invert(bone));
}
