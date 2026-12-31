import type { BattleFighter, BattleState } from "./battleState";
import { facingTo, isStanding } from "./battleState";
import type { Board, DoorId } from "./board";
import type { Footprint } from "./footprint";
import { distanceTo, liesBetween, spotOf } from "./footprint";
import type { Point } from "./point";
import type { GridSpace } from "./ports/gridSpace";
import { levelOf } from "./storeys";
import type { TacticalFact } from "./tacticalEvents";

/** How far beyond a door somebody on either side of it is looked for, in metres. */
const JUST_BEYOND = 0.3;
/** How far out of a door people still go in line with it, in metres. */
const IN_LINE = 0.5;
/** How near to a closed door, in metres, whoever comes through it opens it. */
const OPENS_WITHIN = 1;
/** How near to a doorway somebody still stands in the door's way, in metres. */
const IN_DOORWAY = 0.35;

/** A door of a board: its name, and the ground in its doorway. */
export interface Door {
  readonly id: DoorId;
  readonly ground: Footprint;
}

export function doorsOf({ obstacles }: Pick<Board, "obstacles">): readonly Door[] {
  return obstacles.flatMap(({ wall, footprint }) => (wall?.kind === "door" ? [{ id: wall.id, ground: footprint }] : []));
}

export function findDoor({ board }: Pick<BattleState, "board">, id: DoorId): Door | undefined {
  return doorsOf(board).find((door) => door.id === id);
}

export function isDoorOpen({ openDoors = [] }: Pick<BattleState, "openDoors">, { id }: Door): boolean {
  return openDoors.includes(id);
}

/** Whether a spot is right before or behind a door, from where it is opened and closed. */
export function isAtDoor({ ground }: Door, at: Point, space: GridSpace): boolean {
  return [JUST_BEYOND, -JUST_BEYOND].some((beyond) => space.crowds(at, spotOf(ground, 0, beyond)));
}

/** Whether somebody there is in the way of those who come through a door: beside it, or so near before it that they don't get out of it. */
export function isInWayOf(door: Door, at: Point, space: GridSpace): boolean {
  return isAtDoor(door, at, space) || [IN_LINE, -IN_LINE].some((beyond) => space.crowds(at, spotOf(door.ground, 0, beyond)));
}

/** Whether nobody is in the doorway, so that the door can be closed. */
export function isDoorwayFree({ ground }: Door, { fighters }: Pick<BattleState, "fighters">): boolean {
  return !fighters.some((fighter) => isStanding(fighter) && metresTo(ground, fighter.at) < IN_DOORWAY);
}

/** Whether a closed door is between two spots of one storey. */
export function isDoorShutBetween(battle: Pick<BattleState, "board" | "openDoors">, one: Point, other: Point): boolean {
  return doorsOf(battle.board).some((door) => levelOf(door.ground.at) === levelOf(one) && !isDoorOpen(battle, door) && liesBetween(door.ground, one, other));
}

/** The first closed door somebody on their way is about to come through, and who. */
export function comesThrough(battle: BattleState): { readonly door: Door; readonly fighter: BattleFighter } | null {
  const closed = doorsOf(battle.board).filter((door) => !isDoorOpen(battle, door));
  for (const fighter of battle.fighters) {
    const next = fighter.route[0];
    if (!next || !isStanding(fighter)) continue;
    const door = closed.find(({ ground }) => metresTo(ground, fighter.at) < OPENS_WITHIN && liesBetween(ground, fighter.at, next));
    if (door) return { door, fighter };
  }
  return null;
}

/** Metres from somebody to a doorway on the storey they are on; without end to one over or under them. */
function metresTo(doorway: Footprint, at: Point): number {
  return levelOf(at) === levelOf(doorway.at) ? distanceTo(doorway, at) : Infinity;
}

/** What happens as somebody right beside a door does what it takes: it opens, or closes where it stood open. */
export function turning(door: Door, by: BattleFighter, battle: BattleState): TacticalFact {
  return { type: isDoorOpen(battle, door) ? "doorClosed" : "doorOpened", doorId: door.id, by: by.id, facing: facingTo(by.at, door.ground.at) };
}
