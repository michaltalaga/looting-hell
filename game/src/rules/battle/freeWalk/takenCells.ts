import type { BattleFighter, BattleFighterId } from "../../../domain/battle/battleState";
import { isStanding } from "../../../domain/battle/battleState";
import type { GridSpace } from "../../../domain/battle/ports/gridSpace";
import type { Point } from "../../../domain/battle/point";
import { heightOf, metresBetween } from "../../../domain/battle/point";
import type { OpenGround } from "./openGround";

/** Whoever is on their way would sooner go this much further, in metres, than turn back for a cell. */
const NO_TURNING_BACK = 1.5;

/** Somebody and a cell they could take, and how far it is from them, in metres; one behind somebody on their way counts as further. */
interface Step {
  readonly fighter: BattleFighter;
  readonly cell: Point;
  readonly metres: number;
}

/** The cell each of these takes as a fight begins, none of them one where a thing lies: whoever is nearest to one gets it, and whoever wanted the same takes their next. */
export function takenCells(all: readonly BattleFighter[], ids: readonly BattleFighterId[], space: GridSpace, ground: OpenGround, things: readonly Point[] = []): ReadonlyMap<BattleFighterId, Point> {
  const standing = all.filter(isStanding);
  const taking = standing.filter(({ id }) => ids.includes(id));
  const taken = new Map<BattleFighterId, Point>();
  const stays = standing.filter((fighter) => !ids.includes(fighter.id)).map(({ at }) => at);
  const isFree = (cell: Point) => ![...stays, ...things, ...taken.values()].some((other) => space.sameCell(other, cell));
  const nearestFirst = taking.flatMap((fighter) => stepsFrom(fighter, space, ground)).toSorted((one, other) => one.metres - other.metres);
  for (const { fighter, cell } of nearestFirst) {
    if (!taken.has(fighter.id) && isFree(cell) && !comesBesideAnEnemy(fighter, cell, standing, space)) taken.set(fighter.id, cell);
  }
  // Where a crowd or an enemy leaves none of those, any free cell must do, the nearest as one walks.
  for (const fighter of taking.filter(({ id }) => !taken.has(id))) {
    const cell = space.reachable(fighter.at, Infinity, { occupied: () => false, stopsAt: () => false }).find(({ to }) => isFree(to))?.to;
    if (cell) taken.set(fighter.id, cell);
  }
  return taken;
}

/** The cells round somebody that they can step straight to, their own among them. */
function stepsFrom(fighter: BattleFighter, space: GridSpace, ground: OpenGround): readonly Step[] {
  const { at } = fighter;
  const own = space.cells.find((cell) => space.sameCell(cell, at));
  const near = space.neighbours(at);
  const around = [...near, ...near.flatMap((cell) => space.neighbours(cell))].filter((cell) => ground.isClear(at, cell));
  return [...(own ? [own] : []), ...new Map(around.map((cell) => [`${cell.x} ${cell.z} ${heightOf(cell)}`, cell])).values()].map((cell) => ({ fighter, cell, metres: metresBetween(cell, at) + (isBehind(fighter, cell) ? NO_TURNING_BACK : 0) }));
}

/** Whether somebody on their way would have to turn back for a cell. */
function isBehind({ at, route: [next] }: BattleFighter, cell: Point): boolean {
  return next !== undefined && (next.x - at.x) * (cell.x - at.x) + (next.z - at.z) * (cell.z - at.z) < 0;
}

/** Whether a cell lies next to an enemy whom the fighter wasn't beside already: nobody is thrown into a melee by where the cells happen to lie. */
function comesBesideAnEnemy(fighter: BattleFighter, cell: Point, standing: readonly BattleFighter[], space: GridSpace): boolean {
  return standing.some((other) => other.sideId !== fighter.sideId && space.touches(cell, other.at) && !space.touches(fighter.at, other.at));
}
