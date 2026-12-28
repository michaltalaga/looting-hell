import { floorsOf } from "../../../domain/battle/board";
import type { Footprint } from "../../../domain/battle/footprint";
import { goodsOf } from "../../../domain/battle/goods";
import { isInPassage } from "../../../domain/battle/passages";
import type { Find } from "../../../domain/battle/plunder";
import type { GridSpace } from "../../../domain/battle/ports/gridSpace";
import type { PlunderGround, PlunderPlan } from "../../../domain/battle/ports/plunderPlan";
import type { Point } from "../../../domain/battle/point";
import { isOnFloor } from "../../../domain/battle/storeys";
import type { Household, PropDefinition } from "../../../domain/model/battlefield";
import type { LootDefinition } from "../../../domain/model/loot";
import type { RandomSource } from "../../../domain/ports/randomSource";
import { inAnyOrder, laidOut } from "./layingOut";

/** A house of a board that somebody lives in: what they have, and its floors. */
interface Home {
  readonly household: Household;
  readonly floors: readonly Footprint[];
}

/** What there is to be taken lies in houses, with whoever lives there: on any floor, out of everybody's way, by a wall where there is room. Nothing lies about outside. */
export class PlunderedHouses implements PlunderPlan {
  private readonly props: readonly PropDefinition[];
  private readonly loot: readonly LootDefinition[];

  constructor(props: readonly PropDefinition[], loot: readonly LootDefinition[]) {
    this.props = props;
    this.loot = loot;
  }

  finds(ground: PlunderGround, random: RandomSource): readonly Find[] {
    const { board: { pieces } } = ground;
    const homes = pieces.flatMap(({ propId, at, turn }): Home[] => {
      const { house, household } = this.props.find(({ id }) => id === propId) ?? {};
      return house && household ? [{ household, floors: floorsOf(house, { at, turn }) }] : [];
    });
    return homes.reduce<readonly Find[]>((found, home) => [...found, ...this.thingsIn(home, { ...ground, lying: [...ground.lying, ...found.map(({ at }) => at)] }, random)], []);
  }

  /** What lies in one house, beside all that lies on the ground already. */
  private thingsIn({ household, floors }: Home, ground: PlunderGround, random: RandomSource): readonly Find[] {
    const { board, space, taken } = ground;
    const free = space.cells.filter((cell) => floors.some((floor) => isOnFloor(floor, cell)) && !taken.some((other) => space.sameCell(other, cell)) && !isInPassage(board, space, cell));
    const places = inAnyOrder(free, random).toSorted((one, other) => Number(isByWall(other, floors, space)) - Number(isByWall(one, floors, space)));
    return laidOut(goodsOf(household, this.loot, random), places, ground);
  }
}

/** Whether a cell of a floor is at its edge, with a wall to one side at least. */
function isByWall(cell: Point, floors: readonly Footprint[], space: GridSpace): boolean {
  const all = space.outline(cell).length;
  return space.neighbours(cell).filter((next) => floors.some((floor) => isOnFloor(floor, next)) && space.touches(cell, next)).length < all;
}
