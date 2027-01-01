import type { Board } from "../../../domain/battle/board";
import type { Good } from "../../../domain/battle/goods";
import type { Find } from "../../../domain/battle/plunder";
import type { GridSpace } from "../../../domain/battle/ports/gridSpace";
import type { PlunderGround } from "../../../domain/battle/ports/plunderPlan";
import type { Point } from "../../../domain/battle/point";
import { isOnFloor } from "../../../domain/battle/storeys";
import { lootWorth } from "../../../domain/model/loot";
import type { RandomSource } from "../../../domain/ports/randomSource";
import { cellsAt } from "../freeWalk/sharedSpots";
import { closesNoWay } from "./openWays";

/** These goods, each on the first of these places where nothing lies yet and it is in nobody's way; what finds none is left out. They are numbered on from what lies on the ground already. */
export function laidOut(goods: readonly Good[], places: readonly Point[], { space, wayIn, lying }: PlunderGround): readonly Find[] {
  return goods.reduce<readonly Find[]>((finds, good) => {
    const others = [...lying, ...finds.map(({ at }) => at)];
    const at = places.find((place) => !others.some((other) => space.crowds(other, place)) && closesNoWay(place, wayIn, space, others));
    return at ? [...finds, findOf(good, `find-${others.length + 1}`, at)] : finds;
  }, []);
}

function findOf({ loot, carried, amount }: Good, id: string, at: Point): Find {
  return { id, lootId: loot.id, amount, name: carried.name, propId: carried.prop, bulk: carried.bulk, worth: lootWorth(loot, amount), ...(loot.forCamp ? { forCamp: true, isKnown: true } : {}), at, carrierId: null };
}

/** So many cells round where a group stays, the nearest to it as one walks and none that is taken; on the same floor where that is in a house. */
export function cellsRound(home: Point, count: number, board: Board, space: GridSpace, taken: readonly Point[]): readonly Point[] {
  const indoors = board.floors.find((floor) => isOnFloor(floor, home));
  return cellsAt(space, home, count, (cell) => taken.some((other) => space.crowds(other, cell)) || (indoors !== undefined && !isOnFloor(indoors, cell)));
}

export function inAnyOrder(cells: readonly Point[], random: RandomSource): readonly Point[] {
  return cells.map((cell) => ({ cell, turn: random.next() })).toSorted((one, other) => one.turn - other.turn).map(({ cell }) => cell);
}
