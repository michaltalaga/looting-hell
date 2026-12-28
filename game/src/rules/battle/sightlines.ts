import type { Board, DoorId, Obstacle } from "../../domain/battle/board";
import type { Footprint } from "../../domain/battle/footprint";
import { covers, distanceTo, seenFrom, sharesOver } from "../../domain/battle/footprint";
import type { Point } from "../../domain/battle/point";
import { heightOf, partWay } from "../../domain/battle/point";
import { levelOf, STOREY } from "../../domain/battle/storeys";
import type { Storeys } from "./hexPlaces";

/** How high over their feet people look, and are seen, in metres: scenery at least this tall, with heavy cover, hides what is behind it. */
const SIGHT_HEIGHT = 1.4;
/** How near to a window somebody outside has to be to see in, or somebody inside to see down to another storey, in metres: right before it, not on the next cell. */
const AT_WINDOW = 1;

/** Something that may stand between two spots, and how far from its middle it reaches at most: most of what a board holds lies far off any line, and is passed over by that alone. */
interface Screen {
  readonly obstacle: Obstacle;
  readonly reach: number;
}

/** What stands between two spots of a board, with its doors as they are now. */
export class Sightlines {
  private readonly screens: readonly Screen[];
  /** The parts of houses that let nobody strike through them. */
  private readonly walls: readonly Screen[];
  private readonly storeys: Required<Storeys>;

  constructor({ obstacles, floors = [], stairs = [] }: Pick<Board, "obstacles"> & Storeys, openDoors: readonly DoorId[]) {
    const standing = obstacles.filter(({ wall }) => wall?.kind !== "door" || !openDoors.includes(wall.id));
    this.screens = standing.filter(({ cover, height }) => cover === "heavy" && height >= SIGHT_HEIGHT).map(screenOf);
    this.walls = standing.filter(({ wall }) => wall !== undefined && wall.kind !== "window").map(screenOf);
    this.storeys = { floors, stairs };
  }

  canSee(from: Point, to: Point): boolean {
    return !this.screens.some((screen) => isNearLine(screen, from, to) && hides(screen.obstacle, from, to)) && !this.storeys.floors.some((floor) => this.isUnderCeiling(floor, from, to));
  }

  /** Whether a wall or a closed door stands between two spots next to each other. */
  isWalledOff(one: Point, other: Point): boolean {
    return this.walls.some((wall) => isNearLine(wall, one, other) && standsBetween(wall.obstacle, one, other));
  }

  /** Whether the ceiling over this floor lies between two spots: it is whole but for where stairs lead up through it. */
  private isUnderCeiling(floor: Footprint, from: Point, to: Point): boolean {
    if (heightOf(from) === heightOf(to)) return false;
    const share = (heightOf(floor.at) + STOREY - heightOf(from) - SIGHT_HEIGHT) / (heightOf(to) - heightOf(from));
    if (share <= 0 || share >= 1) return false;
    const through = partWay(from, to, share);
    return covers(floor, through) && !this.storeys.stairs.some((stairs) => heightOf(stairs.at) === heightOf(floor.at) && covers(stairs, through));
  }
}

const screenOf = (obstacle: Obstacle): Screen => ({ obstacle, reach: Math.hypot(obstacle.footprint.width, obstacle.footprint.depth) / 2 });

/** Whether a line between two spots, seen from above, comes as near to the middle of something as any part of that is. */
function isNearLine({ obstacle: { footprint: { at } }, reach }: Screen, from: Point, to: Point): boolean {
  const [x, z] = [to.x - from.x, to.z - from.z];
  const length = x * x + z * z;
  const share = length === 0 ? 0 : Math.min(1, Math.max(0, ((at.x - from.x) * x + (at.z - from.z) * z) / length));
  const [offX, offZ] = [from.x + share * x - at.x, from.z + share * z - at.z];
  return offX * offX + offZ * offZ <= reach * reach;
}

function hides(obstacle: Obstacle, from: Point, to: Point): boolean {
  if (!standsBetween(obstacle, from, to)) return false;
  const { footprint, wall } = obstacle;
  // Whoever is inside sees out of a window from anywhere, but down from it only right at it; from outside one sees in only there.
  if (wall?.kind === "window") return (seenFrom(footprint, from).z > 0 || levelOf(from) !== levelOf(to)) && !isAtWindow(footprint, from);
  // Whoever stands under a tree's crown sees out of it, and is seen.
  return !covers(footprint, from) && !covers(footprint, to);
}

function isAtWindow(opening: Footprint, at: Point): boolean {
  return levelOf(opening.at) === levelOf(at) && distanceTo(opening, at) <= AT_WINDOW;
}

/** Whether the line from one's eyes to the other's comes against something, rather than passing beside, over or under it. */
function standsBetween({ footprint, height }: Obstacle, from: Point, to: Point): boolean {
  const shares = sharesOver(footprint, from, to);
  if (!shares) return false;
  const [one, other] = shares.map((share) => heightOf(from) + (heightOf(to) - heightOf(from)) * share + SIGHT_HEIGHT) as [number, number];
  return Math.min(one, other) <= heightOf(footprint.at) + height && Math.max(one, other) >= heightOf(footprint.at);
}
