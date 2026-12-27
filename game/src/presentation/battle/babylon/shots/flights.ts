import { Matrix, Quaternion, Vector3 } from "@babylonjs/core";
import type { BattleFighterId } from "../../../../domain/battle/battleState";
import type { Board } from "../../../../domain/battle/board";
import type { Footprint } from "../../../../domain/battle/footprint";
import { passesWithin } from "../../../../domain/battle/footprint";
import { heightOf } from "../../../../domain/battle/point";
import type { HouseStoreys } from "../../../../domain/battle/storeys";
import { heightBelow } from "../../../../domain/battle/storeys";
import { shareOf } from "../../../../domain/shares";
import type { HeldPart } from "../../fighterFigure";
import { fraction } from "../../fraction";
import type { Puff } from "./powder";

const GRAVITY = 9.81;
/** How a missile that wounds nobody springs off: back, to a side and up, in metres a second; and how high over the ground or the floor it then lies, in metres. */
const GLANCES = { back: 1.1, aside: 1.7, up: 1.6, lies: 0.02 } as const;
/** The shares of its way aside that it may get, the longest first: the first with no wall in the way, nor anything else that nobody walks through. With none, it falls straight down. */
const SPRINGS_AS_FAR_AS = [1, 0.75, 0.5, 0.25] as const;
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

/** What an arrow has to know of the board it flies over. */
type Ground = Pick<Board, "obstacles" | "floors" | "stairs">;
const BARE: Ground = { obstacles: [], floors: [], stairs: [] };

/** Something that nobody walks through: the ground it stands on, and from what height to what. */
interface Solid {
  readonly ground: Footprint;
  readonly from: number;
  readonly to: number;
}

/** How a missile springs off what it hit if it wounds nobody: where its middle is as it lands and which way it points then, how long it is, how far to a side it gets, how long it falls and which way it lies in the end. */
interface Spring {
  readonly middle: Vector3;
  readonly way: Vector3;
  readonly long: number;
  readonly aside: Vector3;
  readonly falls: number;
  readonly lying: Vector3;
}

/** A missile that was shot, and how it springs off, worked out once: many lie about, and each is drawn in every frame. */
interface Loosed {
  readonly flight: Flight;
  readonly spring: Spring;
}

/** The arrows and bolts on their way, and those lying about that wounded nobody. One that wounds is gone into whom it hit. */
export class Flights {
  private loosed: readonly Loosed[] = [];
  private board = BARE;
  /** What stands on that board that nobody walks through, nor an arrow. */
  private solid: readonly Solid[] = [];

  loose(flight: Flight): void {
    this.loosed = [...this.loosed, { flight, spring: springOf(flight, this.solid, this.board) }].slice(-MOST_LYING);
  }

  /** A shooter's last missile has gone into its target. */
  wounded(shooterId: BattleFighterId): void {
    const last = this.loosed.findLast(({ flight }) => flight.shooterId === shooterId);
    this.loosed = this.loosed.filter((each) => each !== last);
  }

  /** Those that are there at this moment, on this board: another one is clear of them. */
  at(time: number, board: Ground): readonly Flown[] {
    if (board !== this.board) {
      this.clear();
      this.board = board;
      this.solid = board.obstacles.flatMap(({ footing, height }) => (footing ? [{ ground: footing, from: heightOf(footing.at), to: heightOf(footing.at) + height }] : []));
    }
    return this.loosed.map(({ flight, spring }) => ({ part: flight.part, placed: placeOf(time <= flight.landsAt ? flying(flight, time) : sprungOff(spring, time - flight.landsAt)) }));
  }

  /** The streaks behind those on their way, the thinner the longer ago the missile went by. */
  wakes(time: number): readonly Puff[] {
    return this.loosed.filter(({ flight }) => time < flight.landsAt + WAKE.lasts).flatMap(({ flight }) => wakeOf(flight, time));
  }

  /** They are gone at once, as when the battle goes back to an earlier moment. */
  clear(): void {
    this.loosed = [];
  }
}

/** Where a missile's tail is, and which way it points. */
interface Lie {
  readonly tail: Vector3;
  readonly way: Vector3;
}

/** A missile on its way, in the arc that its weight gives it. */
function flying({ tail, head, target, leavesAt, landsAt }: Flight, time: number): Lie {
  const lasts = Math.max(landsAt - leavesAt, 1e-3);
  const gone = shareOf(time, leavesAt, leavesAt + lasts);
  const line = target.subtract(head);
  const drop = (GRAVITY * lasts ** 2) / 2;
  const at = head.add(line.scale(gone)).addInPlaceFromFloats(0, drop * gone * (1 - gone), 0);
  const way = line.addInPlaceFromFloats(0, drop * (1 - 2 * gone), 0).normalize();
  return { tail: at.subtractInPlace(way.scale(Vector3.Distance(tail, head))), way };
}

function wakeOf(flight: Flight, time: number): readonly Puff[] {
  const every = (WAKE.apart * (flight.landsAt - flight.leavesAt)) / Vector3.Distance(flight.head, flight.target);
  const [first, last] = [Math.max(flight.leavesAt, time - WAKE.lasts), Math.min(time, flight.landsAt)];
  return Array.from({ length: Math.max(0, Math.ceil((last - first) / every)) }, (_, index) => {
    const wentBy = last - index * every;
    return { at: flying(flight, wentBy).tail, width: WAKE.width, heat: 0, thick: WAKE.thick * (1 - (time - wentBy) / WAKE.lasts), turn: 0, lit: 1 };
  });
}

/** How it springs off, in some way of its own, among things like these and down to what is under it. */
function springOf(flight: Flight, solid: readonly Solid[], storeys: HouseStoreys): Spring {
  const { tail, way } = flying(flight, flight.landsAt);
  const long = Vector3.Distance(flight.tail, flight.head);
  const middle = tail.add(way.scale(long / 2));
  const [side, turn] = [0, 1].map((which) => fraction(Math.round(flight.leavesAt * 1000) * 2 + which)) as [number, number];
  const level = new Vector3(way.x, 0, way.z).normalize();
  const floor = heightBelow(storeys, middle);
  const falls = (GLANCES.up + Math.sqrt(GLANCES.up ** 2 + 2 * GRAVITY * Math.max(0, middle.y - floor - GLANCES.lies))) / GRAVITY;
  const aside = new Vector3(level.z, 0, -level.x).scaleInPlace((side < 0.5 ? -1 : 1) * GLANCES.aside * (0.6 + 0.4 * side) * falls).addInPlace(level.scale(-GLANCES.back * falls));
  const inTheWay = solid.filter(({ from, to }) => middle.y >= from && floor < to);
  const share = SPRINGS_AS_FAR_AS.find((far) => !inTheWay.some(({ ground }) => passesWithin(ground, middle, middle.add(aside.scale(far)), long / 2))) ?? 0;
  const yaw = turn * Math.PI * 2;
  return { middle, way, long, aside: aside.scaleInPlace(share), falls, lying: new Vector3(Math.cos(yaw), 0, Math.sin(yaw)) };
}

/** It tumbles as it springs off, and lies flat where it comes down. */
function sprungOff({ middle, way, long, aside, falls, lying }: Spring, since: number): Lie {
  const flown = Math.min(since, falls);
  const share = flown / falls;
  const at = middle.add(aside.scale(share)).addInPlaceFromFloats(0, GLANCES.up * flown - (GRAVITY * flown ** 2) / 2, 0);
  const tumbled = Vector3.TransformNormal(Vector3.Lerp(way, lying, share).normalize(), Matrix.RotationAxis(Vector3.Cross(lying, Vector3.Up()), Math.PI * 2 * TUMBLES * (1 - share)));
  return { tail: at.subtractInPlace(tumbled.scale(long / 2)), way: tumbled };
}

/** The place of what is made pointing upward from its tail. */
function placeOf({ tail, way }: Lie): Matrix {
  return Quaternion.FromUnitVectorsToRef(Vector3.Up(), way, new Quaternion()).toRotationMatrix(new Matrix()).multiply(Matrix.Translation(tail.x, tail.y, tail.z));
}
