import type { Mesh, Vector3 } from "@babylonjs/core";
import type { Direction, Way } from "../../campMoments";
import { PiecedMesh } from "./piecedMesh";
import type { Piece, Stood } from "./pieces";
import { glided, poseOf, secondsOf, strikesAt } from "./ways";

/** How long a building takes to go up whole, in seconds: so much for each piece that comes or goes, within these, but never less than this many times as long as its slowest piece. */
const TAKES = { each: 0.034, least: 4.5, most: 9, slowest: 1.9 } as const;
/** Torn down, it goes this much faster. */
const TEARING = 1.7;
/** What of the building before isn't in the new one is cleared away first: over up to this share of the time, by how much there is of it; the new one begins once so much of that is done. */
const CLEARING = { most: 0.6, before: 0.4 } as const;

/** A piece that struck the ground or the building: what it was, where, and how wide it is, in metres. */
export interface Strike {
  readonly way: Way;
  readonly direction: Direction;
  readonly at: Vector3;
  readonly wide: number;
}

/** What moves on its own in a building going up or coming down. */
interface Mover {
  readonly mesh: PiecedMesh;
  readonly index: number;
  /** When its turn comes, from 0 to 1, and whether it is there from then on or until then. */
  readonly turn: number;
  readonly comes: boolean;
  /** Where it stood in the building before, where it did. */
  readonly stood: Stood | null;
  /** How much of its way it is there. */
  there: number;
}

/**
 * A building on its way from what stood there before to what is to stand there, both made of pieces: what isn't in the
 * new one is taken down, the new pieces go up in turn, each in its own way, and those in both move to their new place.
 * It can go so far and stop, and go back.
 */
export class Construction {
  /** How much of the building is to be up, from 0 to 1: it goes there by itself. */
  goal: number;
  private readonly before: PiecedMesh;
  private readonly after: PiecedMesh;
  private readonly movers: readonly Mover[];
  private readonly strike: (strike: Strike) => void;
  private readonly seconds: number;
  private share: number;

  /** `follows`: whether `after` is `before` a level higher, so that pieces of the one may be the other's. */
  constructor(before: Mesh, after: Mesh, follows: boolean, share: number, strike: (strike: Strike) => void) {
    this.before = new PiecedMesh(before);
    this.after = new PiecedMesh(after);
    this.strike = strike;
    this.share = this.goal = share;
    const staying = new Set(follows ? this.after.pieces.flatMap(({ stood }) => stood?.piece ?? []) : []);
    const leaving = this.before.pieces.flatMap((piece, index) => (staying.has(index) ? [] : [{ piece, index }]));
    const clearing = CLEARING.most * (leaving.length / (leaving.length + this.after.pieces.length));
    const begins = clearing * CLEARING.before;
    const slowest = Math.max(0, ...leaving.map(({ piece }) => secondsOf(piece.way, "down")), ...this.after.pieces.map(({ way }) => secondsOf(way, "up")));
    this.seconds = Math.max(slowest * TAKES.slowest, Math.min(TAKES.most, Math.max(TAKES.least, (leaving.length + this.after.pieces.length) * TAKES.each)));
    this.movers = [
      ...leaving.map(({ piece, index }) => this.mover(this.before, index, clearing * (1 - doneBy(piece, this.before.pieces)), false, null)),
      ...this.after.pieces.map(({ turn, stood }, index) => this.mover(this.after, index, begins + (1 - begins) * turn, true, follows ? stood : null)),
    ];
    for (const index of staying) this.before.hide(index);
    for (const mover of this.movers) this.lay(mover);
    this.show();
  }

  /** Whether nothing moves any more. */
  get rests(): boolean {
    return this.share === this.goal && this.movers.every((mover) => mover.there === this.wanted(mover));
  }

  /** Moves everything on by so many seconds. */
  update(seconds: number): void {
    const direction: Direction = this.goal >= this.share ? "up" : "down";
    const step = (seconds / this.seconds) * (direction === "up" ? 1 : TEARING);
    this.share = toward(this.share, this.goal, step);
    for (const mover of this.movers) {
      const wanted = this.wanted(mover);
      if (mover.there === wanted) continue;
      const goes: Direction = wanted > mover.there ? "up" : "down";
      const { way } = mover.mesh.pieces[mover.index] as { readonly way: Way };
      const before = mover.there;
      mover.there = toward(before, wanted, seconds / secondsOf(way, goes));
      this.lay(mover, goes);
      const strikes = strikesAt(way, goes);
      if (!mover.stood && before !== strikes && Math.min(before, mover.there) <= strikes && Math.max(before, mover.there) >= strikes) this.strike(this.strikeOf(mover, way, goes));
    }
    this.show();
  }

  /** Leaves every piece where it belongs, for good. */
  release(): void {
    this.before.release();
    this.after.release();
  }

  private mover(mesh: PiecedMesh, index: number, turn: number, comes: boolean, stood: Mover["stood"]): Mover {
    const mover = { mesh, index, turn, comes, stood, there: 0 };
    return { ...mover, there: this.wanted(mover) };
  }

  /** Whether a piece is to be there by now, 1, or not, 0. */
  private wanted({ turn, comes }: Pick<Mover, "turn" | "comes">): number {
    // Before any of it is begun and once all of it is done, nothing is left half way.
    const come = this.share >= 1 || (this.share > 0 && this.share > turn);
    return come === comes ? 1 : 0;
  }

  /** Puts a piece where it is by now, on its way up or down. */
  private lay({ mesh, index, there, stood }: Mover, direction: Direction = "up"): void {
    const { way, room } = mesh.pieces[index] as PiecedMesh["pieces"][number];
    if (there === 1) mesh.rest(index);
    else if (stood) mesh.pose(index, glided(there, stood, room));
    else if (there === 0) mesh.hide(index);
    else mesh.pose(index, poseOf(way, direction, there, room));
  }

  private strikeOf({ mesh, index }: Mover, way: Way, direction: Direction): Strike {
    const { low, high } = (mesh.pieces[index] as PiecedMesh["pieces"][number]).room;
    // What comes out of the ground or falls to it strikes it; what is put up strikes where it goes.
    const y = way === "rise" || way === "hoist" || direction === "down" ? 0 : low[1];
    return { way, direction, at: mesh.inWorld([(low[0] + high[0]) / 2, y, (low[2] + high[2]) / 2]), wide: Math.max(high[0] - low[0], high[2] - low[2]) };
  }

  private show(): void {
    this.before.show();
    this.after.show();
  }
}

/** When a piece was up as its building was raised, from 0 to 1: as the next one's turn came. It is the other way round as the building comes down. */
function doneBy({ turn }: Pick<Piece, "turn">, pieces: readonly Pick<Piece, "turn">[]): number {
  return Math.min(1, ...pieces.map((other) => other.turn).filter((other) => other > turn));
}

function toward(from: number, to: number, step: number): number {
  return Math.abs(to - from) <= step ? to : from + Math.sign(to - from) * step;
}
