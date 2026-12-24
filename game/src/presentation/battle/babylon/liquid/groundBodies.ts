import type { SceneryPiece } from "../../../../domain/battle/board";
import type { Point } from "../../../../domain/battle/point";
import type { PropDefinition, PropLiquid } from "../../../../domain/model/battlefield";
import type { LiquidBody } from "./liquidBody";
import { eased } from "./liquidBody";

/** A liquid on the ground lies this far over it, in metres: enough to be drawn on top of it, and under the marks and stains that are drawn there too. */
const SKIN = 0.012;
/** How deep a stream looks where a piece of it stands, and where none does, so that it can be waded; and how deep a pool looks, in metres. */
const DEEP = 0.6;
const FORD = 0.1;
const POOL = 0.45;
/** Past the end of a piece a stream gets shallow over this length, in metres, and at a ford it is this much wider. */
const SHELVING = 0.9;
const FORD_WIDER = 1.18;
/** A stream's middle strays from its line, and its shores from their width, by this much, in metres: once in about this many metres. */
const STRAY = { middle: 0.2, width: 0.16, every: 1.35 } as const;
/** A stream wells up out of the ground at one side of the board, so that its near shore lies this far past the edge, in metres. */
const SOURCE = 0.6;
/** How much slower it runs along its shores than in its middle, and how slowly the liquid in a pool or a bowl turns. */
const SLOW_SHORES = 0.55;
export const TURNING = 0.3;
/** Pieces this near to being in line, in metres, are one stream. */
const IN_LINE = 0.5;

/** A piece of scenery with a liquid in it. */
export interface LiquidPiece {
  readonly piece: SceneryPiece;
  readonly prop: PropDefinition;
  readonly liquid: PropLiquid;
}

/** The two ways a stream's line may run on the board. */
type Axis = "x" | "z";
const other = (axis: Axis): Axis => (axis === "x" ? "z" : "x");
const axisOf = ({ turn }: SceneryPiece): Axis => (turn % 2 === 0 ? "x" : "z");

/** The streams these pieces make up: those in one line are one stream, from one side of the board to the other. */
export function streamsOf(pieces: readonly LiquidPiece[]): LiquidBody[] {
  const lines: LiquidPiece[][] = [];
  for (const found of pieces) {
    const line = lines.find(([first]) => first !== undefined && isInLine(first, found));
    if (line) line.push(found);
    else lines.push([found]);
  }
  return lines.map(streamThrough);
}

function isInLine(one: LiquidPiece, next: LiquidPiece): boolean {
  const axis = axisOf(one.piece);
  return one.prop.id === next.prop.id && axis === axisOf(next.piece) && Math.abs(one.piece.at[other(axis)] - next.piece.at[other(axis)]) < IN_LINE;
}

/** A stream along the line of these pieces: deep where they are, a ford between them, running toward the far end of the line. */
function streamThrough(line: readonly LiquidPiece[]): LiquidBody {
  const [{ piece: first, prop, liquid }] = line as [LiquidPiece];
  const axis = axisOf(first);
  const across = other(axis);
  const middle = line.reduce((sum, { piece }) => sum + piece.at[across], 0) / line.length;
  const reach = prop.size.width / 2;
  const half = liquid.depth / 2;
  const deepAt = (along: number) => Math.max(...line.map(({ piece }) => 1 - eased((Math.abs(along - piece.at[axis]) - reach) / SHELVING)));
  return {
    kind: liquid.kind,
    height: SKIN + liquid.height,
    boils: liquid.boils === true,
    lieAt(at) {
      const along = at[axis];
      const deep = deepAt(along);
      const wide = half * (FORD_WIDER + (1 - FORD_WIDER) * deep) + STRAY.width * waver(along, 2.1);
      const off = at[across] - middle - STRAY.middle * waver(along, 0);
      const before = Math.max(0, wide - SOURCE - along);
      const out = Math.hypot(before, off);
      const speed = 1 - SLOW_SHORES * Math.min(1, out / wide) ** 2;
      return { shore: wide - out, bed: FORD + (DEEP - FORD) * deep, flow: axis === "x" ? { x: speed, z: 0 } : { x: 0, z: speed } };
    },
  };
}

/** A pool on the ground round a spot, turning slowly. */
export function poolOf({ piece: { at: middle, turn }, liquid }: LiquidPiece): LiquidBody {
  const [wide, long] = turn % 2 === 0 ? [liquid.width / 2, liquid.depth / 2] : [liquid.depth / 2, liquid.width / 2];
  return {
    kind: liquid.kind,
    height: SKIN + liquid.height,
    boils: liquid.boils === true,
    lieAt(at) {
      const [x, z] = [at.x - middle.x, at.z - middle.z];
      return { shore: (1 - Math.hypot(x / wide, z / long)) * Math.min(wide, long), bed: POOL, flow: turningAt(x / wide, z / long) };
    },
  };
}

/** Which way a liquid that turns round its middle runs at a spot, its rim 1 away. */
export function turningAt(x: number, z: number): Point {
  return { x: -z * TURNING, z: x * TURNING };
}

/** A line that wavers between about -1 and 1, the same each time. */
function waver(along: number, shift: number): number {
  const at = along / STRAY.every + shift;
  return Math.sin(at) * 0.6 + Math.sin(at * 2.3 + shift) * 0.4;
}
