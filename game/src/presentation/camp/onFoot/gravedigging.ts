import { graveOf, isInTheWayTo } from "../road/cemetery";
import type { GraveWork } from "../road/graveWork";
import { FILLED, isHeaped, OPEN, SPADEFUL, strokeOf, UNTOUCHED } from "../road/graveWork";
import { besideOf } from "../road/ground";
import type { Pose } from "../road/poses";
import { POSES } from "../road/poses";
import type { Goings } from "./goings";
import { digRoom } from "./inTheWay";

/** Somebody who is to be buried in a grave, by its number, and whether they lie in it by now, blessed, with nobody but whoever digs still to come there. */
export interface Burial {
  readonly grave: number;
  readonly isLaid: boolean;
}

/** What whoever digs does, and at which grave. */
interface Task {
  readonly grave: number;
  readonly does: keyof typeof STANDS;
}

/** Where whoever digs a grave and fills it in stands, at its foot with the heap within a spade's reach, and where they wait out of the way of those who carry, beside its middle. */
const STANDS = {
  waits: { x: -0.95, out: 1.55, turn: 135, doing: "stand" },
  digs: { x: 0.05, out: 1.58, turn: 180, doing: "dig" },
  fills: { x: 0.05, out: 1.58, turn: 180, doing: "shovel" },
} as const;

/**
 * What whoever keeps the graves does while the dead are brought: from the moment they are on their way, a grave is dug for
 * each of them, one after another, and filled in once they lie there. Before that no ground is broken. Where there is
 * nobody who digs, it is done all the same.
 */
export class Gravedigging {
  private readonly goings: Goings;
  private readonly gravedigger: () => string | null;
  /** How far the work at the grave of everybody still to be buried has got. */
  private works: ReadonlyMap<number, GraveWork> = new Map();
  private task: Task | null = null;

  constructor(goings: Goings, gravedigger: () => string | null) {
    this.goings = goings;
    this.gravedigger = gravedigger;
  }

  /** How far each of the graves has got, by their numbers. */
  get graves(): ReadonlyMap<number, GraveWork> {
    return this.works;
  }

  /** Whether a grave is dug, and whether it is filled in again, with all that marks it. */
  isDug(grave: number): boolean {
    return this.workAt(grave).dug >= OPEN.dug;
  }
  isFilled(grave: number): boolean {
    return this.workAt(grave).filled >= FILLED.filled;
  }

  /** Has only these be buried from now on, in this order: whoever digs starts on what there is to do for them now, and goes back to where they belong once there is nothing. */
  see(to: readonly Burial[]): void {
    this.works = new Map(to.map(({ grave }) => [grave, this.workAt(grave)]));
    const task = this.taskFor(to);
    if (task?.grave === this.task?.grave && task?.does === this.task?.does) return;
    this.task = task;
    const id = this.gravedigger();
    if (id !== null) this.goings.send(id, task && { ...besideOf(graveOf(task.grave), STANDS[task.does]), doing: STANDS[task.does].doing });
  }

  /** Lets so many seconds of work pass, once whoever digs is there. */
  pass(seconds: number): void {
    const { task } = this;
    if (!task || task.does === "waits" || !this.isThere) return;
    const work = this.workAt(task.grave);
    const far = seconds / SPADEFUL;
    if (task.does === "digs" && work.dug === 0) this.goings.standsInTheWay(digRoom(graveOf(task.grave)));
    this.works = new Map([...this.works, [task.grave, task.does === "digs" ? { ...work, dug: Math.min(OPEN.dug, work.dug + far) } : { ...work, filled: Math.min(FILLED.filled, work.filled + far) }]]);
  }

  /** What whoever digs does at every moment of it, so that the spade goes with the earth; null for anybody else, and while nobody digs. */
  poseOf(id: string): Pose | null {
    const { task } = this;
    if (!task || task.does === "waits" || id !== this.gravedigger() || !this.isThere) return null;
    const work = this.workAt(task.grave);
    return isHeaped(work) ? POSES.stand : { ...(task.does === "digs" ? POSES.dig : POSES.shovel), at: strokeOf(work) };
  }

  /** Whether whoever digs is where they work. */
  private get isThere(): boolean {
    const id = this.gravedigger();
    return id === null || this.goings.isInPlace(id);
  }

  private workAt(grave: number): GraveWork {
    return this.works.get(grave) ?? UNTOUCHED;
  }

  /** A hole once begun is dug to its floor. Then earth goes over whoever lies in theirs, before the next is dug. */
  private taskFor(burials: readonly Burial[]): Task | null {
    const begun = burials.find(({ grave }) => this.workAt(grave).dug > 0 && !this.isDug(grave));
    const laid = burials.find(({ isLaid }) => isLaid);
    const next = burials.find(({ grave }, index) => !this.isDug(grave) && !burials.slice(0, index).some((earlier) => isInTheWayTo(grave, earlier.grave)));
    if (begun) return { grave: begun.grave, does: "digs" };
    if (laid) return { grave: laid.grave, does: "fills" };
    if (next) return { grave: next.grave, does: "digs" };
    return burials[0] ? { grave: burials[0].grave, does: "waits" } : null;
  }
}
