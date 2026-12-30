import { apart, distanceTo } from "../../battle/room/lines";
import type { Line } from "../../battle/room/lines";
import type { GroundPoint } from "../road/ground";

/** What nobody walks through: a line on the ground, such as a body lying there, or a point for somebody standing, and how near its middle one may come, in metres. */
export interface Obstacle extends Line {
  readonly clear: number;
  /** Whether it goes on past its ends, as far as anybody could go: there is no way round it. */
  readonly isEndless?: boolean;
}

/** The ground is looked at in squares so large, in metres. */
export const SQUARE = 0.15;
/** More room to spare than this makes no difference to anybody, in metres. */
const PLENTY = 0.6;
/** An obstacle that stands out of others by no more than this is left out, in metres. */
const SLIGHTLY = 0.05;
/** The ground is known this far past everything on it, in metres, so that there is a way round the last thing too. */
const PAST_ALL = 1;

/** How much further than they must people keep off whatever stands about, square by square: less than 0 where they are in something, and no more than makes a difference. */
export class RoomToSpare {
  readonly columns: number;
  readonly rows: number;
  private readonly left: number;
  private readonly near: number;
  private readonly spare: Float32Array;

  /** `places`: those that have to be on it. It ends so many metres `round` them, or, with none given, past everything on it but what is endless. */
  constructor(places: readonly GroundPoint[], obstacles: readonly Obstacle[], round: number | null = null) {
    let [left, right, near, far] = [Infinity, -Infinity, Infinity, -Infinity];
    const takeIn = ({ x, z }: GroundPoint, reach: number) => {
      [left, right, near, far] = [Math.min(left, x - reach), Math.max(right, x + reach), Math.min(near, z - reach), Math.max(far, z + reach)];
    };
    for (const place of places) takeIn(place, round ?? PAST_ALL);
    if (round === null) { for (const { from, to, clear, isEndless } of obstacles) if (!isEndless) { for (const end of [from, to]) takeIn(end, clear + PAST_ALL); } }
    [this.left, this.near] = [left, near];
    this.columns = Math.ceil((right - left) / SQUARE) + 1;
    this.rows = Math.ceil((far - near) / SQUARE) + 1;
    this.spare = new Float32Array(this.columns * this.rows).fill(PLENTY);
    // One that hardly stands out of others makes no difference, and there are many in a house.
    for (const obstacle of obstacles.toSorted((one, other) => other.clear - one.clear)) if (!this.covers(obstacle)) this.put(obstacle);
  }

  /** The square nearest to a place. */
  squareOf({ x, z }: GroundPoint): number {
    return Math.round((z - this.near) / SQUARE) * this.columns + Math.round((x - this.left) / SQUARE);
  }

  middleOf(square: number): GroundPoint {
    return { x: this.left + (square % this.columns) * SQUARE, z: this.near + Math.floor(square / this.columns) * SQUARE };
  }

  in(square: number): number {
    return this.spare[square] as number;
  }

  /** How much there is right here, from the squares round it. */
  at(x: number, z: number): number {
    const [column, row] = [(x - this.left) / SQUARE, (z - this.near) / SQUARE];
    const first = Math.floor(row) * this.columns + Math.floor(column);
    const [across, along] = [column - Math.floor(column), row - Math.floor(row)];
    const [here, beyond] = [first, first + this.columns].map((square) => this.in(square) * (1 - across) + this.in(square + 1) * across) as [number, number];
    return here * (1 - along) + beyond * along;
  }

  /** Whether others take all of its room, from one end to the other: both ends alone may be in something else, such as those who carry a stretcher between them. */
  private covers({ from, to, clear }: Obstacle): boolean {
    const steps = Math.ceil(apart(from, to) / SQUARE);
    return Array.from({ length: steps + 1 }, (_, step) => step / Math.max(1, steps)).every((share) => {
      const place = { x: from.x + (to.x - from.x) * share, z: from.z + (to.z - from.z) * share };
      return this.has(place) && this.in(this.squareOf(place)) <= SLIGHTLY - clear;
    });
  }

  private has({ x, z }: GroundPoint): boolean {
    return x >= this.left && x <= this.left + (this.columns - 1) * SQUARE && z >= this.near && z <= this.near + (this.rows - 1) * SQUARE;
  }

  private put(obstacle: Obstacle): void {
    const { from, to, clear } = obstacle;
    const reach = clear + PLENTY;
    const [firstColumn, lastColumn] = [Math.max(0, Math.ceil((Math.min(from.x, to.x) - reach - this.left) / SQUARE)), Math.min(this.columns - 1, Math.floor((Math.max(from.x, to.x) + reach - this.left) / SQUARE))];
    const [firstRow, lastRow] = [Math.max(0, Math.ceil((Math.min(from.z, to.z) - reach - this.near) / SQUARE)), Math.min(this.rows - 1, Math.floor((Math.max(from.z, to.z) + reach - this.near) / SQUARE))];
    const spot = { x: 0, z: 0 };
    for (let row = firstRow; row <= lastRow; row += 1) {
      spot.z = this.near + row * SQUARE;
      for (let column = firstColumn; column <= lastColumn; column += 1) {
        spot.x = this.left + column * SQUARE;
        const square = row * this.columns + column;
        const spare = distanceTo(obstacle, spot) - clear;
        if (spare < this.in(square)) this.spare[square] = spare;
      }
    }
  }
}
