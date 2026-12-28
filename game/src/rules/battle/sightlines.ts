import type { Board, DoorId, Obstacle } from "../../domain/battle/board";
import type { Footprint } from "../../domain/battle/footprint";
import { covers, distanceTo, seenFrom, sharesOver } from "../../domain/battle/footprint";
import type { Point } from "../../domain/battle/point";
import { heightOf, partWay } from "../../domain/battle/point";
import { levelOf, STOREY } from "../../domain/battle/storeys";
import type { Storeys } from "./hexPlaces";
import { Screens } from "./screens";

/** How high over their feet people look, and are seen, in metres: scenery at least this tall, with heavy cover, hides what is behind it. */
const SIGHT_HEIGHT = 1.4;
/** How near to a window somebody outside has to be to see in, or somebody inside to see down to another storey, in metres: right before it, not on the next cell. */
const AT_WINDOW = 1;

/** What stands between two spots of a board, with its doors as they are now. */
export class Sightlines {
  private readonly screens: Screens;
  /** The parts of houses that let nobody strike through them. */
  private readonly walls: Screens;
  private readonly storeys: Required<Storeys>;

  constructor({ obstacles, floors = [], stairs = [] }: Pick<Board, "obstacles"> & Storeys, openDoors: readonly DoorId[]) {
    const standing = obstacles.filter(({ wall }) => wall?.kind !== "door" || !openDoors.includes(wall.id));
    this.screens = new Screens(standing.filter(({ cover, height }) => cover === "heavy" && height >= SIGHT_HEIGHT));
    this.walls = new Screens(standing.filter(({ wall }) => wall !== undefined && wall.kind !== "window"));
    this.storeys = { floors, stairs };
  }

  canSee(from: Point, to: Point): boolean {
    return !this.screens.hasBetween(from, to, (obstacle) => hides(obstacle, from, to)) && !this.storeys.floors.some((floor) => this.isUnderCeiling(floor, from, to));
  }

  /** Whether a wall or a closed door stands between two spots next to each other. */
  isWalledOff(one: Point, other: Point): boolean {
    return this.walls.hasBetween(one, other, (wall) => standsBetween(wall, one, other));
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
