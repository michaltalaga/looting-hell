import { Matrix, Quaternion, Vector3 } from "@babylonjs/core";
import type { BattleFighterId } from "../../../../domain/battle/battleState";
import type { HeldPart } from "../../fighterFigure";
import { fraction } from "../../fraction";
import type { Puff } from "./powder";

const GRAVITY = 9.81;
/** How a missile that wounds nobody springs off: back, to a side and up, in metres a second; and how high over the ground it then lies, in metres. */
const GLANCES = { back: 1.1, aside: 1.7, up: 1.6, lies: 0.02 } as const;
/** How often it turns over on its way down. */
const TUMBLES = 1.5;
/** At most this many lie about on a board: the oldest are the first to go. */
const MOST_LYING = 40;
/** The pale streak of air that a missile leaves behind it, as so thin a thing flying so fast is hard to see: for how long each spot of it is seen, in seconds, how far apart they are and how wide, in metres, and how thick the nearest to the missile. */
const WAKE = { lasts: 0.14, apart: 0.02, width: 0.024, thick: 0.35 } as const;

/** An arrow or a bolt that has left a weapon. Its moments are on the battle's clock, in seconds. */
export interface Flight {
  readonly shooterId: BattleFighterId;
  readonly part: HeldPart;
  /** Where its tail and its head were as it left, and where its head hits. */
  readonly tail: Vector3;
  readonly head: Vector3;
  readonly target: Vector3;
  readonly leavesAt: number;
  readonly landsAt: number;
}

/** Where something that was shot is now: its own axes, as it is made, taken to the board's. */
export interface Flown {
  readonly part: HeldPart;
  readonly placed: Matrix;
}

/** The arrows and bolts on their way, and those lying about that wounded nobody. One that wounds is gone into whom it hit. */
export class Flights {
  private flights: readonly Flight[] = [];
  private board: unknown = null;

  loose(flight: Flight): void {
    this.flights = [...this.flights, flight].slice(-MOST_LYING);
  }

  /** A shooter's last missile has gone into its target. */
  wounded(shooterId: BattleFighterId): void {
    const last = this.flights.findLast((flight) => flight.shooterId === shooterId);
    this.flights = this.flights.filter((flight) => flight !== last);
  }

  /** Those that are there at this moment, on this board: another one is clear of them. */
  at(time: number, board: unknown): readonly Flown[] {
    if (board !== this.board) this.clear();
    this.board = board;
    return this.flights.map((flight) => ({ part: flight.part, placed: placeOf(flight, time) }));
  }

  /** The streaks behind those on their way, the thinner the longer ago the missile went by. */
  wakes(time: number): readonly Puff[] {
    return this.flights.filter(({ landsAt }) => time < landsAt + WAKE.lasts).flatMap((flight) => wakeOf(flight, time));
  }

  /** They are gone at once, as when the battle goes back to an earlier moment. */
  clear(): void {
    this.flights = [];
  }
}

/** A missile's place: on its way in the arc that its weight gives it, or springing off what it hit until it lies on the ground. */
function placeOf(flight: Flight, time: number): Matrix {
  const { tail, head, target, leavesAt, landsAt } = flight;
  const lasts = Math.max(landsAt - leavesAt, 1e-3);
  const gone = Math.min(1, Math.max(0, (time - leavesAt) / lasts));
  const line = target.subtract(head);
  const drop = (GRAVITY * lasts ** 2) / 2;
  const at = head.add(line.scale(gone)).addInPlaceFromFloats(0, drop * gone * (1 - gone), 0);
  const way = line.addInPlaceFromFloats(0, drop * (1 - 2 * gone), 0).normalize();
  const long = Vector3.Distance(tail, head);
  return time <= landsAt ? pointing(at.subtract(way.scale(long)), way) : glanced(flight, at.subtractInPlace(way.scale(long / 2)), way, long, time - landsAt);
}

function wakeOf(flight: Flight, time: number): readonly Puff[] {
  const every = (WAKE.apart * (flight.landsAt - flight.leavesAt)) / Vector3.Distance(flight.head, flight.target);
  const [first, last] = [Math.max(flight.leavesAt, time - WAKE.lasts), Math.min(time, flight.landsAt)];
  return Array.from({ length: Math.max(0, Math.ceil((last - first) / every)) }, (_, index) => {
    const wentBy = last - index * every;
    return { at: placeOf(flight, wentBy).getTranslation(), width: WAKE.width, heat: 0, thick: WAKE.thick * (1 - (time - wentBy) / WAKE.lasts), turn: 0, lit: 1 };
  });
}

/** Its place once it has sprung off, from where its middle was: it tumbles, and lies flat where it comes down, turned in some way of its own. */
function glanced({ leavesAt }: Flight, middle: Vector3, way: Vector3, long: number, since: number): Matrix {
  const [side, turn] = [0, 1].map((which) => fraction(Math.round(leavesAt * 1000) * 2 + which)) as [number, number];
  const level = new Vector3(way.x, 0, way.z).normalize();
  const aside = new Vector3(level.z, 0, -level.x);
  const up = GLANCES.up;
  const falls = (up + Math.sqrt(up ** 2 + 2 * GRAVITY * Math.max(0, middle.y - GLANCES.lies))) / GRAVITY;
  const flown = Math.min(since, falls);
  const at = middle.add(level.scale(-GLANCES.back * flown)).addInPlace(aside.scale((side < 0.5 ? -1 : 1) * GLANCES.aside * (0.6 + 0.4 * side) * flown));
  at.y = middle.y + up * flown - (GRAVITY * flown ** 2) / 2;
  const yaw = turn * Math.PI * 2;
  const lying = new Vector3(Math.cos(yaw), 0, Math.sin(yaw));
  const share = flown / falls;
  const tumbled = Vector3.TransformNormal(Vector3.Lerp(way, lying, share).normalize(), Matrix.RotationAxis(Vector3.Cross(lying, Vector3.Up()), Math.PI * 2 * TUMBLES * (1 - share)));
  return pointing(at.subtract(tumbled.scale(long / 2)), tumbled);
}

/** What is made pointing upward from its tail, with its tail here and pointing there. */
function pointing(tail: Vector3, way: Vector3): Matrix {
  return Quaternion.FromUnitVectorsToRef(Vector3.Up(), way, new Quaternion()).toRotationMatrix(new Matrix()).multiply(Matrix.Translation(tail.x, tail.y, tail.z));
}
