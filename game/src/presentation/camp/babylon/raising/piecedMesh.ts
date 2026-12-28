import type { AbstractMesh, Mesh } from "@babylonjs/core";
import { VertexBuffer } from "@babylonjs/core";
import { heldNearer, WIND, WIND_WIDE } from "../../../battle/babylon/wind/looseCloth";
import { Matrix, spotIn } from "../../../space/matrix";
import { Vector3 } from "../../../space/vector3";
import type { Piece, Triple } from "./pieces";
import { piecesOf } from "./pieces";
import type { PieceRoom, Pose } from "./ways";

/** What a corner has that moves with it: where it is, which way it faces, how its picture lies there, whose fourth number stays, and how far it may go in the wind. */
const MOVED = [
  { kind: VertexBuffer.PositionKind, wide: 3 },
  { kind: VertexBuffer.NormalKind, wide: 3 },
  { kind: VertexBuffer.TangentKind, wide: 4 },
  { kind: WIND, wide: WIND_WIDE },
] as const;

/** Numbers of every corner of a mesh, as they were made and as they are now. */
interface Corners {
  readonly kind: string;
  readonly wide: number;
  readonly made: Float32Array;
  readonly now: Float32Array;
}

/** A building's mesh whose pieces can each be moved on their own, whatever other copies of its model do. */
export class PiecedMesh {
  readonly pieces: readonly (Piece & { readonly room: PieceRoom })[];
  private readonly mesh: Mesh;
  private readonly corners: readonly Corners[];
  private stale = false;

  constructor(mesh: Mesh) {
    this.mesh = mesh;
    mesh.makeGeometryUnique();
    this.corners = MOVED.flatMap(({ kind, wide }) => {
      const made = mesh.getVerticesData(kind, true, true);
      if (!made) return [];
      const now = Float32Array.from(made);
      mesh.setVerticesData(kind, now, true, wide);
      return [{ kind, wide, made: Float32Array.from(made), now }];
    });
    const rooms = roomsOf(piecesOf(mesh), this.corners[0]?.made ?? new Float32Array());
    this.pieces = piecesOf(mesh).map((piece, index) => ({ ...piece, room: rooms[index] as PieceRoom }));
    // Babylon has just measured the mesh anew, as if it stood in the middle of the world.
    mesh.refreshBoundingInfo();
    // Its pieces go further out than its finished shape, by which the viewer's sight of it is judged.
    mesh.alwaysSelectAsActiveMesh = true;
  }

  /** Puts a piece where it belongs. */
  rest(index: number): void {
    this.move(index, (made, now, from, to) => now.set(made.subarray(from, to), from));
  }

  /** Has a piece not be there: all its corners are at one spot, where no wind moves them. */
  hide(index: number): void {
    this.move(index, (_made, now, from, to, { kind }) => {
      if (kind === VertexBuffer.PositionKind || kind === WIND) now.fill(0, from, to);
    });
  }

  /** Has a piece stand off its place. */
  pose(index: number, pose: Pose): void {
    const { room } = this.pieces[index] as { readonly room: PieceRoom };
    const lean = leaning(pose.tip, room.out);
    const { about, by, size } = pose;
    const [placed, faced, laid] = [
      ([x, y, z]: Triple): Triple => {
        const [ax, ay, az] = lean([(x - about[0]) * size[0], (y - about[1]) * size[1], (z - about[2]) * size[2]]);
        return [ax + about[0] + by[0], ay + about[1] + by[1], az + about[2] + by[2]];
      },
      ([x, y, z]: Triple): Triple => lean([x / (size[0] || 1), y / (size[1] || 1), z / (size[2] || 1)]),
      ([x, y, z]: Triple): Triple => lean([x * size[0], y * size[1], z * size[2]]),
    ];
    const how = { [VertexBuffer.PositionKind]: placed, [VertexBuffer.NormalKind]: faced, [VertexBuffer.TangentKind]: laid };
    this.move(index, (made, now, from, to, { kind, wide }) => {
      if (kind === WIND) {
        for (let at = from; at < to; at += wide) now.set(heldNearer(made.subarray(at, at + wide), size[1]), at);
        return;
      }
      const moved = how[kind] as (at: Triple) => Triple;
      for (let at = from; at < to; at += wide) now.set(moved([made[at] as number, made[at + 1] as number, made[at + 2] as number]), at);
    });
  }

  /** Where a spot of the model is in the world. */
  inWorld([x, y, z]: Triple): Vector3 {
    return spotIn(new Vector3(x, y, z), this.mesh.computeWorldMatrix(true));
  }

  /** Where a place in the world is on the model's axes. */
  fromWorld(at: Vector3): Triple {
    const { x, y, z } = spotIn(at, Matrix.Invert(this.mesh.computeWorldMatrix(true)));
    return [x, y, z];
  }

  /** Has what was moved since the last time be seen. */
  show(): void {
    if (!this.stale) return;
    this.stale = false;
    for (const { kind, now } of this.corners) this.mesh.updateVerticesData(kind, now);
  }

  /** Puts every piece where it belongs, for good. */
  release(): void {
    this.pieces.forEach((_, index) => this.rest(index));
    this.show();
    this.mesh.alwaysSelectAsActiveMesh = false;
  }

  private move(index: number, change: (made: Float32Array, now: Float32Array, from: number, to: number, corners: Corners) => void): void {
    const { first, corners } = this.pieces[index] as Piece;
    for (const each of this.corners) change(each.made, each.now, first * each.wide, (first + corners) * each.wide, each);
    this.stale = true;
  }
}

/** Whether a part of a model has anything to it, and so pieces. */
export const isDrawn = (mesh: AbstractMesh): mesh is Mesh => mesh.getTotalVertices() > 0;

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
