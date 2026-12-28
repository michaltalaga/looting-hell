import type { CornerNumbers, LoosePart } from "../../engine/thingEngine";
import { Matrix, spotIn } from "../../space/matrix";
import { Vector3 } from "../../space/vector3";
import type { PartThere } from "../stage/partThere";
import type { Piece, Triple } from "./pieces";
import { piecesOf } from "./pieces";
import type { PieceRoom, Pose } from "./ways";

/** Which of a corner's numbers for the wind says how far it is from where its cloth is held. */
const FAR = 2;

/** What of a thing that stands there is taken apart. */
export type WholePart = Pick<PartThere, "corners" | "notes" | "at" | "loosen">;

/** A part of a thing whose pieces can each be moved on their own, whatever other copies of its model do. */
export class PiecedPart {
  readonly pieces: readonly (Piece & { readonly room: PieceRoom })[];
  /** Where its own axes are in the world. */
  private readonly at: Matrix;
  private readonly loose: LoosePart;
  private stale = false;

  constructor(part: WholePart) {
    this.at = part.at;
    this.loose = part.loosen();
    const pieces = piecesOf(part);
    const rooms = roomsOf(pieces, Float32Array.from(part.corners));
    this.pieces = pieces.map((piece, index) => ({ ...piece, room: rooms[index] as PieceRoom }));
  }

  /** Puts a piece where it belongs. */
  rest(index: number): void {
    this.move(index, ({ made, now }, from, to) => now.set(made.subarray(from, to), from));
  }

  /** Has a piece not be there: all its corners are at one spot, where no wind moves them. */
  hide(index: number): void {
    this.move(index, ({ kind, now }, from, to) => {
      if (kind === "places" || kind === "wind") now.fill(0, from, to);
    });
  }

  /** Has a piece stand off its place. */
  pose(index: number, pose: Pose): void {
    const { room } = this.pieces[index] as { readonly room: PieceRoom };
    const lean = leaning(pose.tip, room.out);
    const { about, by, size } = pose;
    const how = {
      places([x, y, z]: Triple): Triple {
        const [ax, ay, az] = lean([(x - about[0]) * size[0], (y - about[1]) * size[1], (z - about[2]) * size[2]]);
        return [ax + about[0] + by[0], ay + about[1] + by[1], az + about[2] + by[2]];
      },
      facings: ([x, y, z]: Triple): Triple => lean([x / (size[0] || 1), y / (size[1] || 1), z / (size[2] || 1)]),
      lies: ([x, y, z]: Triple): Triple => lean([x * size[0], y * size[1], z * size[2]]),
    };
    this.move(index, ({ kind, wide, made, now }, from, to) => {
      for (let at = from; at < to; at += wide) {
        // Cloth that is still rolled up is held nearer.
        if (kind === "wind") now.set(made.subarray(at, at + wide).map((value, which) => (which === FAR ? value * size[1] : value)), at);
        else now.set(how[kind]([made[at] as number, made[at + 1] as number, made[at + 2] as number]), at);
      }
    });
  }

  /** Where a spot of the model is in the world. */
  inWorld([x, y, z]: Triple): Vector3 {
    return spotIn(new Vector3(x, y, z), this.at);
  }

  /** Where a place in the world is on the model's axes. */
  fromWorld(at: Vector3): Triple {
    const { x, y, z } = spotIn(at, Matrix.Invert(this.at));
    return [x, y, z];
  }

  /** Has what was moved since the last time be seen. */
  show(): void {
    if (!this.stale) return;
    this.stale = false;
    this.loose.show();
  }

  /** Puts every piece where it belongs, for good. */
  release(): void {
    this.stale = false;
    this.loose.settle();
  }

  private move(index: number, change: (corners: CornerNumbers, from: number, to: number) => void): void {
    const { first, corners } = this.pieces[index] as Piece;
    for (const each of this.loose.numbers) change(each, first * each.wide, (first + corners) * each.wide);
    this.stale = true;
  }
}

/** Tips a way over by an angle toward `out`. */
function leaning(angle: number, [outX, outZ]: readonly [number, number]): (way: Triple) => Triple {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  return ([x, y, z]) => {
    const along = x * outX + z * outZ;
    const further = along * cos + y * sin - along;
    return [x + further * outX, y * cos - along * sin, z + further * outZ];
  };
}

/** The room each piece takes in a model with these corners. */
function roomsOf(pieces: readonly Piece[], places: Float32Array): readonly PieceRoom[] {
  const boxes = pieces.map(({ first, corners }) => boxOf(places.subarray(first * 3, (first + corners) * 3)));
  const whole = boxOf(places);
  return boxes.map((box, index) => ({ ...box, out: outward(box, whole, index) }));
}

function boxOf(places: Float32Array): Pick<PieceRoom, "low" | "high"> {
  const low: [number, number, number] = [Infinity, Infinity, Infinity];
  const high: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  places.forEach((place, at) => {
    const axis = (at % 3) as 0 | 1 | 2;
    low[axis] = Math.min(low[axis], place);
    high[axis] = Math.max(high[axis], place);
  });
  return { low, high };
}

/** A piece this near the building's middle, in metres, has no outward side: it is given one. */
const IN_THE_MIDDLE = 0.15;
/** The turn from one such piece's side to the next one's, in radians, so that neighbours part. */
const APART = 2.4;

function outward({ low, high }: Pick<PieceRoom, "low" | "high">, whole: Pick<PieceRoom, "low" | "high">, index: number): readonly [number, number] {
  const x = (low[0] + high[0] - whole.low[0] - whole.high[0]) / 2;
  const z = (low[2] + high[2] - whole.low[2] - whole.high[2]) / 2;
  const far = Math.hypot(x, z);
  return far < IN_THE_MIDDLE ? [Math.sin(index * APART), Math.cos(index * APART)] : [x / far, z / far];
}
