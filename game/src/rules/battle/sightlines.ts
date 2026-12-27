import type { Board, DoorId, Obstacle } from "../../domain/battle/board";
import { covers, distanceTo, liesBetween, seenFrom } from "../../domain/battle/footprint";
import type { Point } from "../../domain/battle/point";

/** Scenery at least this tall, in metres, with heavy cover, hides what is behind it. */
const SIGHT_HEIGHT = 1.4;
/** How near to a window somebody outside has to be to see in, in metres: right before it, not on the next cell. */
const AT_WINDOW = 1;

/** What stands between two spots of a board, with its doors as they are now. */
export class Sightlines {
  private readonly screens: readonly Obstacle[];
  /** The parts of houses that let nobody strike through them. */
  private readonly walls: readonly Obstacle[];

  constructor({ obstacles }: Pick<Board, "obstacles">, openDoors: readonly DoorId[]) {
    const standing = obstacles.filter(({ wall }) => wall?.kind !== "door" || !openDoors.includes(wall.id));
    this.screens = standing.filter(({ cover, height }) => cover === "heavy" && height >= SIGHT_HEIGHT);
    this.walls = standing.filter(({ wall }) => wall !== undefined && wall.kind !== "window");
  }

  canSee(from: Point, to: Point): boolean {
    return !this.screens.some((screen) => hides(screen, from, to));
  }

  /** Whether a wall or a closed door stands between two spots next to each other. */
  isWalledOff(one: Point, other: Point): boolean {
    return this.walls.some(({ footprint }) => liesBetween(footprint, one, other));
  }
}

function hides({ footprint, wall }: Obstacle, from: Point, to: Point): boolean {
  if (!liesBetween(footprint, from, to)) return false;
  if (wall?.kind === "window") return seenFrom(footprint, from).z > 0 && distanceTo(footprint, from) > AT_WINDOW;
  // Whoever stands under a tree's crown sees out of it, and is seen.
  return !covers(footprint, from) && !covers(footprint, to);
}
