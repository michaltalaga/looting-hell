import type { Mesh } from "@babylonjs/core";
import type { WorkedMove, Working } from "./figure.ts";

/** What a worked move is made with. */
export interface Worker {
  readonly mesh: Mesh;
  readonly before: Mesh | null;
}

interface Making extends Worker {
  readonly move: WorkedMove;
  working: Working;
  /** How long it still rests before it is made again, in seconds; null while it goes on. */
  rests: number | null;
}

/** The moves worked by code that the figures on a stage make now: each over and over, resting a moment as it ends. */
export class WorkedMoves {
  private readonly rest: number;
  private makings: Making[] = [];

  /** `rest`: how long a figure stays as a move leaves it, in seconds. */
  constructor(rest: number) {
    this.rest = rest;
  }

  play(move: WorkedMove, worker: Worker): void {
    this.makings.push({ ...worker, move, working: move.begin(worker.mesh, worker.before), rests: null });
  }

  update(seconds: number): void {
    for (const making of this.makings) {
      if (making.rests === null) {
        if (!making.working.update(seconds)) making.rests = this.rest;
      } else if (making.rests > seconds) making.rests -= seconds;
      else {
        making.working.end();
        making.working = making.move.begin(making.mesh, making.before);
        making.rests = null;
      }
    }
  }

  /** Nobody makes any more, and all is as it was made. */
  stop(): void {
    for (const { working } of this.makings) working.end();
    this.makings = [];
  }
}
