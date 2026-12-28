import type { SceneryPiece } from "../../../../domain/battle/board";
import { seenFrom, spotOf } from "../../../../domain/battle/footprint";
import type { Point } from "../../../../domain/battle/point";
import type { PropDefinition } from "../../../../domain/model/battlefield";
import type { PropLiquid } from "../../../../domain/model/scenery";
import { eased } from "../../../../domain/shares";
import type { LiquidBody } from "./liquidBody";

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
/** A stream comes out of the mouth of its spring as narrow as that, and widens to its full width over this length, in metres. */
const WIDENING = 2.6;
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
const axisOf = ({ turn }: SceneryPiece): Axis => (turn % 180 === 0 ? "x" : "z");

/** The streams these pieces make up, springs among them: those in one line are one stream, from its spring, or else from one side of the board, to the other side. */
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
  return one.liquid.kind === next.liquid.kind && axis === axisOf(next.piece) && Math.abs(one.piece.at[other(axis)] - next.piece.at[other(axis)]) < IN_LINE;
}

/** Where a stream begins, and which way along its line it runs from there: up it (1) or down it (-1). */
interface Source {
  readonly at: number;
  readonly way: 1 | -1;
  /** How wide its mouth is, in metres. */
  readonly wide: number;
}

/** A stream along the line of these pieces: deep where they are, a ford between them, running from its spring, or where it has none from the near end of the line to the far one. */
function streamThrough(line: readonly LiquidPiece[]): LiquidBody {
  const spring = line.find(({ liquid }) => liquid.form === "spring");
  const { piece: first, liquid } = (line.find((found) => found !== spring) ?? spring) as LiquidPiece;
  const axis = axisOf(first);
  const across = other(axis);
  const middle = line.reduce((sum, { piece }) => sum + piece.at[across], 0) / line.length;
  const half = liquid.depth / 2;
  const source: Source | null = spring ? { at: spring.piece.at[axis], way: runsOut(spring.piece), wide: spring.liquid.depth } : null;
  const way = source?.way ?? 1;
  /** How far down the stream a spot is from where it begins: a stream with no spring comes from beyond the board. */
  const down = (along: number) => (source ? (along - source.at) * source.way : Number.POSITIVE_INFINITY);
  const deepAt = (along: number) => Math.max(...line.map(({ piece, prop }) => 1 - eased((Math.abs(along - piece.at[axis]) - prop.size.width / 2) / SHELVING)));
  return {
    kind: liquid.kind,
    height: SKIN + liquid.height,
    boils: line.some((found) => found.liquid.boils),
    lieAt(at) {
      const along = at[axis];
      const from = down(along);
      const deep = deepAt(along);
      const full = half * (FORD_WIDER + (1 - FORD_WIDER) * deep) + STRAY.width * waver(along, 2.1);
      const wide = source ? source.wide / 2 + (full - source.wide / 2) * eased(from / WIDENING) : full;
      const off = at[across] - middle - STRAY.middle * waver(along, 0);
      const out = Math.hypot(Math.max(0, -from), off);
      const speed = way * (1 - SLOW_SHORES * Math.min(1, out / wide) ** 2);
      return { shore: wide - out, bed: FORD + (DEEP - FORD) * deep, flow: axis === "x" ? { x: speed, z: 0 } : { x: 0, z: speed } };
    },
  };
}

/** Which way a spring's stream runs out of it: to the right, as seen from its front, up the board's axis or down it. */
function runsOut({ turn }: SceneryPiece): 1 | -1 {
  return turn === 90 || turn === 180 ? 1 : -1;
}

/** A pool on the ground round a spot, turning slowly. */
export function poolOf({ piece, liquid }: LiquidPiece): LiquidBody {
  const [wide, long] = [liquid.width / 2, liquid.depth / 2];
  return {
    kind: liquid.kind,
    height: SKIN + liquid.height,
    boils: liquid.boils === true,
    lieAt(at) {
      const own = seenFrom(piece, at);
      const [x, z] = [own.x / wide, own.z / long];
      const flow = turningAt(x, z);
      return { shore: (1 - Math.hypot(x, z)) * Math.min(wide, long), bed: POOL, flow: spotOf({ at: { x: 0, z: 0 }, turn: piece.turn }, flow.x, flow.z) };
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
