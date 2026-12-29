import type { BoardPicture } from "../../../../application/view/battle/boardPicture";
import type { Footprint } from "../../../../domain/battle/footprint";
import { liesBetween } from "../../../../domain/battle/footprint";
import { heightOf } from "../../../../domain/battle/point";
import { heightBelow, STOREY } from "../../../../domain/battle/storeys";
import type { Spillage } from "../../fighterFigure";
import { fraction } from "../../fraction";
import type { Spill } from "./spill";

/** Drops a blow spills: at least this many, more for each wound it takes, and never more than this. */
const LEAST_DROPS = 20;
const DROPS_PER_WOUND = 4;
const MOST_DROPS = 90;
/** How fast drops fly, in metres a second: on along the blow's way, to either side of it, and up. */
const ONWARD = { least: 0.4, most: 3.4 };
const SIDEWAYS = 1.3;
const UPWARD = { least: 0.3, most: 3.1 };
const GRAVITY = 9.81;
/** How wide drops are, in metres: most are small. */
const WIDTH = { least: 0.018, most: 0.06 };
/** How far from where the blow landed they start, in metres. */
const WOUND = 0.12;
/** How much wider a wet drop is once it has hit the ground. */
const SPLASHED = 4.5;
/** Spots that lie on the board at most: the oldest are the first to go. */
const MOST_LYING = 800;
/** Numbers drawn for each drop. */
const DRAWS = 6;

/** A drop in the air: where it is, how fast it flies, in metres and seconds, and how wide it is. */
export interface FlyingDrop {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly speed: { readonly x: number; readonly y: number; readonly z: number };
  readonly width: number;
  readonly of: Spillage;
}

/** A spot left on the ground or a floor by a drop, longer than wide the faster it came in, turned the way it flew. */
export interface Spot {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly width: number;
  readonly length: number;
  readonly turn: number;
  readonly of: Spillage;
}

/** What is thrown about: what still flies, and what lies on the ground and on floors. */
export interface Spattered {
  readonly flying: readonly FlyingDrop[];
  readonly lying: readonly Spot[];
}

/** What blows have spilled, as drops that fly and fall and the spots they leave where they land. The same blows always spill alike. */
export class Spatter implements Spattered {
  private drops: readonly FlyingDrop[] = [];
  private spots: readonly Spot[] = [];
  private spilled = 0;
  private board: BoardPicture | null = null;
  /** What is under the walls of the board's houses, on every storey, where no doorway lets drops through. */
  private walls: readonly Footprint[] = [];

  get flying(): readonly FlyingDrop[] {
    return this.drops;
  }

  get lying(): readonly Spot[] {
    return this.spots;
  }

  spill(spill: Spill): void {
    const count = Math.min(MOST_DROPS, LEAST_DROPS + Math.round(spill.wounds * DROPS_PER_WOUND));
    this.drops = [...this.drops, ...Array.from({ length: count }, (_, index) => dropOf(spill, this.spilled + index))];
    this.spilled += count;
  }

  /** All that was spilled is gone, as when the battle goes back to an earlier moment. */
  clean(): void {
    this.drops = [];
    this.spots = [];
  }

  /** Lets the drops fly on, as far as a house's wall; those that come down on the board or on a floor stay lying there, until another board takes its place. */
  step(seconds: number, board: BoardPicture): void {
    if (board !== this.board) {
      this.board = board;
      this.walls = board.obstacles.filter(({ wall }) => wall && wall.kind !== "door").map(({ footprint }) => footprint);
      this.clean();
    }
    if (this.drops.length === 0) return;
    const moved = this.drops.map((drop) => ({ drop: stoppedBy(this.walls, drop, flownOn(drop, seconds)), floor: heightBelow(board, drop) }));
    this.drops = moved.filter(({ drop, floor }) => drop.y > floor).map(({ drop }) => drop);
    const landed = moved.filter(({ drop: { x, y, z }, floor }) => y <= floor && x >= 0 && z >= 0 && x <= board.width && z <= board.depth);
    if (landed.length > 0) this.spots = [...this.spots, ...landed.map(({ drop, floor }) => spotOf(drop, floor))].slice(-MOST_LYING);
  }
}

function dropOf({ from, away, of }: Spill, number: number): FlyingDrop {
  const drawn = (which: number) => fraction(number * DRAWS + which);
  const between = ({ least, most }: { readonly least: number; readonly most: number }, share: number) => least + (most - least) * share;
  const onward = between(ONWARD, drawn(0));
  const sideways = SIDEWAYS * (drawn(1) * 2 - 1);
  // Few drops are big, and those fly less far.
  const heft = drawn(2) ** 2;
  const aside = WOUND * (drawn(4) * 2 - 1);
  return {
    x: from.x - away.z * aside,
    y: from.y + WOUND * (drawn(5) * 2 - 1),
    z: from.z + away.x * aside,
    speed: { x: away.x * onward - away.z * sideways, y: between(UPWARD, drawn(3)) * (1 - heft / 2), z: away.z * onward + away.x * sideways },
    width: between(WIDTH, heft),
    of,
  };
}

function flownOn({ x, y, z, speed, width, of }: FlyingDrop, seconds: number): FlyingDrop {
  const falling = speed.y - GRAVITY * seconds;
  return { x: x + speed.x * seconds, y: y + ((speed.y + falling) / 2) * seconds, z: z + speed.z * seconds, speed: { ...speed, y: falling }, width, of };
}

/** A drop that has flown on, or, where a wall was in its way, one that falls straight down before it. */
function stoppedBy(walls: readonly Footprint[], before: FlyingDrop, flown: FlyingDrop): FlyingDrop {
  const isInTheWay = (wall: Footprint) => before.y >= heightOf(wall.at) && before.y < heightOf(wall.at) + STOREY && liesBetween(wall, before, flown);
  return walls.some(isInTheWay) ? { ...flown, x: before.x, z: before.z, speed: { x: 0, y: flown.speed.y, z: 0 } } : flown;
}

function spotOf({ x, z, speed, width, of }: FlyingDrop, y: number): Spot {
  const along = Math.hypot(speed.x, speed.z);
  const wide = of.wet ? width * SPLASHED : width;
  return { x, y, z, width: wide, length: wide * (1 + along / ONWARD.most), turn: Math.atan2(speed.x, speed.z), of };
}
