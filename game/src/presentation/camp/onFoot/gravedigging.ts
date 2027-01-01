import type { Room } from "../../battle/room/room";
import type { Marker } from "../road/cemetery";
import type { GraveWork } from "../road/graveWork";
import { FILLED, isHeaped, OPEN, SPADEFUL, strokeOf, UNTOUCHED } from "../road/graveWork";
import type { Standing } from "../road/ground";
import { besideOf } from "../road/ground";
import type { Pose } from "../road/poses";
import { POSES } from "../road/poses";
import type { Goings } from "./goings";
import type { GraveWays } from "./graveWays";
import type { MarkerPaths } from "./gravestones";
import { Gravestones } from "./gravestones";
import { digRoom } from "./inTheWay";
import type { Left } from "./performer";

/** Somebody who is to be buried in a grave, by its number, what is to mark it, whether those who carry them are on the last of their way there, and whether they lie in it by now, blessed, with nobody but whoever digs still to come there. */
export interface Burial {
  readonly grave: number;
  readonly marker: Marker;
  readonly isLetIn: boolean;
  readonly isLaid: boolean;
}

/** What whoever digs does, and at which grave. */
interface Task {
  readonly grave: number;
  readonly does: keyof typeof STANDS;
}

/** Where whoever digs a grave and fills it in stands, at its foot with the heap within a spade's reach, where they rest from that, and where they wait beside it, out of the way of those who carry somebody to that very grave. */
const STANDS = {
  waits: { x: -0.95, out: 1.55, turn: 135, doing: "stand" },
  rests: { x: 0.05, out: 1.58, turn: 180, doing: "stand" },
  digs: { x: 0.05, out: 1.58, turn: 180, doing: "dig" },
  fills: { x: 0.05, out: 1.58, turn: 180, doing: "shovel" },
} as const;

/**
 * What whoever keeps the graves does while the dead are brought: from the moment they are on their way, a grave is dug for
 * each of them, one after another, and filled in once they lie there; then the graves are marked. Before that no ground
 * is broken. Whoever digs keeps out of the way of those who carry, and so does the earth: neither is where somebody is to
 * come by. Where there is nobody who digs, it is done all the same.
 */
export class Gravedigging {
  private readonly goings: Goings;
  private readonly ways: GraveWays;
  private readonly gravedigger: () => string | null;
  /** How far the work at the grave of everybody still to be buried has got. */
  private works: ReadonlyMap<number, GraveWork> = new Map();
  private task: Task | null = null;
  private readonly marking: Gravestones;

  constructor(goings: Goings, ways: GraveWays, gravedigger: () => string | null, markers: MarkerPaths) {
    this.goings = goings;
    this.ways = ways;
    this.gravedigger = gravedigger;
    this.marking = new Gravestones(goings, ways, gravedigger, markers);
  }

  /** Whether whoever digs is still at anything of it: once all is done, they go back for their spade. */
  get isGoingOn(): boolean {
    return this.works.size > 0 || this.marking.isGoingOn;
  }

  /** How far each of the graves has got, by their numbers. */
  get graves(): ReadonlyMap<number, GraveWork> {
    return this.works;
  }

  /** Whether somebody may be carried to a grave: it is dug, neither another one that is still open nor whoever digs is in their way, and if those wait for somebody, they do so by now. */
  isReady(grave: number): boolean {
    const { task } = this;
    if (!task || !this.isDug(grave) || this.isInTheWay(task, grave) || (isIdle(task) && !this.isThere)) return false;
    return ![...this.works].some(([other, work]) => work.dug > 0 && !isHeaped(work) && this.ways.isOpenInTheWayTo(grave, other));
  }
  /** All the room whoever digs may take at a grave until it is filled in; "not yet" while it isn't known. */
  roomAt(grave: number): Room | "not yet" {
    const rooms = (["waits", "digs", "fills"] as const).map((does) => this.roomOf({ grave, does }));
    return rooms.some((room) => room === "not yet") ? "not yet" : rooms.flatMap((room) => (room === "not yet" ? [] : room));
  }
  /** Whether a grave is dug, and whether it is filled in again, with all that marks it. */
  isDug(grave: number): boolean {
    return this.workAt(grave).dug >= OPEN.dug;
  }
  isFilled(grave: number): boolean {
    return this.workAt(grave).filled >= FILLED.filled;
  }

  /** Whether what marks a grave stands there, of those that are dug here. */
  isMarked(grave: number): boolean {
    return this.marking.isMarked(grave);
  }
  /** The kind of marker of which none stands ready now; null while one of each does. */
  get markerOut(): Marker | null {
    return this.marking.isOut;
  }
  /** Where somebody left their spade, and the room it takes there. */
  leftBy(id: string): Left | null {
    return this.marking.leftBy(id);
  }
  get rooms(): readonly Room[] {
    return this.marking.rooms;
  }

  /** Has only these be buried from now on, in this order: whoever digs starts on what there is to do for them now, and goes back to where they belong once there is nothing. */
  see(to: readonly Burial[]): void {
    this.works = new Map(to.map(({ grave }) => [grave, this.workAt(grave)]));
    this.marking.see(to.map(({ grave, marker }) => ({ grave, marker, isFilled: this.isFilled(grave) })));
    const open = to.filter(({ grave }) => !this.isFilled(grave));
    // Whoever has begun to mark graves is sent about for that until it is done.
    const isMarking = this.marking.isGoingOn || (to.length > 0 && open.length === 0);
    const task = isMarking ? null : this.taskFor(open);
    if (task?.grave === this.task?.grave && task?.does === this.task?.does) return;
    this.task = task;
    const id = this.gravedigger();
    if (id !== null && !isMarking) this.goings.send(id, task && { ...this.standOf(task), doing: STANDS[task.does].doing });
  }

  /** Lets so many seconds of work pass, once whoever digs is there. */
  pass(seconds: number): void {
    this.marking.pass(seconds);
    const { task } = this;
    if (!task || isIdle(task) || !this.isThere) return;
    const work = this.workAt(task.grave);
    const far = seconds / SPADEFUL;
    if (task.does === "digs" && work.dug === 0) this.goings.standsInTheWay(digRoom(this.ways.graveOf(task.grave)));
    this.works = new Map([...this.works, [task.grave, task.does === "digs" ? { ...work, dug: Math.min(OPEN.dug, work.dug + far) } : { ...work, filled: Math.min(FILLED.filled, work.filled + far) }]]);
  }

  /** Has all of it be over at once. */
  end(): void {
    this.marking.end();
    this.task = null;
    this.works = new Map();
  }

  /** What whoever digs does at every moment of it, so that the spade goes with the earth; null for anybody else, and while nobody digs. */
  poseOf(id: string): Pose | null {
    const { task } = this;
    if (!task || isIdle(task) || id !== this.gravedigger() || !this.isThere) return null;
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

  /**
   * A hole once begun is dug to its floor. Then earth goes over whoever lies in theirs where the open grave is in the way
   * of somebody still to come; the next is dug, but none that would be in the way of somebody who comes before; and at last
   * the others are filled in. Nothing is begun where whoever digs would be in the way of those who are on the last of theirs.
   */
  private taskFor(burials: readonly Burial[]): Task | null {
    const begun = burials.find(({ grave }) => this.workAt(grave).dug > 0 && !this.isDug(grave));
    if (begun) return { grave: begun.grave, does: "digs" };
    const toCome = burials.filter(({ isLaid }) => !isLaid);
    const comingIn = toCome.filter(({ isLetIn }) => isLetIn);
    const fills = burials.filter(({ isLaid }) => isLaid).map(({ grave }): Task => ({ grave, does: "fills" })).filter((task) => this.isClearOf(task, comingIn));
    const digs = burials
      .filter(({ grave }, index) => !this.isDug(grave) && !burials.slice(0, index).some((earlier) => toCome.includes(earlier) && this.ways.isOpenInTheWayTo(earlier.grave, grave)))
      .map(({ grave }): Task => ({ grave, does: "digs" }));
    return fills.find(({ grave }) => toCome.some((other) => this.ways.isOpenInTheWayTo(other.grave, grave))) ??
      digs.find((task) => this.isClearOf(task, comingIn)) ??
      fills.find((task) => this.isClearOf(task, toCome)) ??
      this.idle(toCome);
  }

  /** With nothing to do for now, whoever digs stays where they are if nobody is to come by there, or else waits by the grave furthest from where everybody comes in. */
  private idle(toCome: readonly Burial[]): Task | null {
    const furthest = this.ways.furthestIn(toCome.map(({ grave }) => grave));
    if (furthest === undefined) return null;
    const { task } = this;
    const stays: Task | null = task && (isIdle(task) ? task : { grave: task.grave, does: "rests" });
    return stays && this.isClearOf(stays, toCome) ? stays : { grave: furthest, does: "waits" };
  }

  private isClearOf(task: Task, burials: readonly Burial[]): boolean {
    return !burials.some(({ grave }) => this.isInTheWay(task, grave));
  }

  /** Whether whoever digs would be in the way of those who carry somebody to a grave. Where they wait beside that same grave they never are. */
  private isInTheWay(task: Task, grave: number): boolean {
    if (this.gravedigger() === null || (task.does === "waits" && task.grave === grave)) return false;
    const room = this.roomOf(task);
    return room === "not yet" || this.ways.isInTheWayTo(grave, room);
  }

  /** The room whoever digs takes as they do this; none where there is nobody, and "not yet" while it isn't known. */
  private roomOf(task: Task): Room | "not yet" {
    const id = this.gravedigger();
    return id === null ? [] : this.goings.roomDoing(id, [POSES[STANDS[task.does].doing]], this.standOf(task));
  }

  private standOf({ grave, does }: Task): Standing {
    return besideOf(this.ways.graveOf(grave), STANDS[does]);
  }
}

const isIdle = ({ does }: Task): boolean => does === "waits" || does === "rests";
