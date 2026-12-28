import { spotIn, wayIn } from "../../../space/matrix";
import { Vector3 } from "../../../space/vector3";
import { pieceMatrix } from "../../stage/scenery/piecePlace";
import type { LiquidPiece } from "./groundBodies";
import { turningAt } from "./groundBodies";
import type { LiquidSheet } from "./liquidSheet";

/** How deep a bowl looks, in metres. */
const BED = 0.5;
/** A vessel's liquid reaches its rim with no shore: its shore lies this far under the rim, in metres. */
const PAST_RIM = 0.3;
/** How many sides a bowl's surface has, and how many rows and columns a trough's. */
const ROUND = 20;
const ROWS = 3;
const COLUMNS = 5;

/** Fills a bowl or a trough to its rim: a round surface, or a square one. */
export function fillVessel(sheet: LiquidSheet, { piece, liquid }: LiquidPiece): void {
  const place = pieceMatrix(piece);
  const [wide, long] = [liquid.width / 2, liquid.depth / 2];
  /** A corner by where it is between the middle and the rim, which is 1 away. */
  const corner = (x: number, z: number, fromRim: number) => {
    const at = spotIn(new Vector3(x * wide, liquid.height, z * long), place);
    const flow = wayIn(new Vector3(turningAt(x, z).x, 0, turningAt(x, z).z), place);
    return { place: [at.x, at.y, at.z], normal: [0, 1, 0], lie: { shore: PAST_RIM + fromRim * Math.min(wide, long), bed: BED, flow: { x: flow.x, z: flow.z } }, run: { x: at.x, z: at.z } } as const;
  };
  if (liquid.form === "trough") {
    const spread = (index: number, count: number) => (index / (count - 1)) * 2 - 1;
    const corners = Array.from({ length: ROWS * COLUMNS }, (_, index) => {
      const [x, z] = [spread(index % COLUMNS, COLUMNS), spread(Math.floor(index / COLUMNS), ROWS)];
      return corner(x, z, 1 - Math.max(Math.abs(x), Math.abs(z)));
    });
    sheet.grid(corners, COLUMNS, liquid.boils === true);
    return;
  }
  const ring = (out: number) =>
    Array.from({ length: ROUND + 1 }, (_, side) => {
      const turn = (side / ROUND) * 2 * Math.PI;
      return corner(Math.cos(turn) * out, Math.sin(turn) * out, 1 - out);
    });
  sheet.grid([...ring(0), ...ring(0.6), ...ring(1)], ROUND + 1, liquid.boils === true);
}
