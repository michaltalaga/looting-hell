import { floorsOf } from "../../../domain/battle/board";
import type { Footprint } from "../../../domain/battle/footprint";
import { isInPassage } from "../../../domain/battle/passages";
import type { Find } from "../../../domain/battle/plunder";
import type { GridSpace } from "../../../domain/battle/ports/gridSpace";
import type { PlunderGround, PlunderPlan } from "../../../domain/battle/ports/plunderPlan";
import type { Point } from "../../../domain/battle/point";
import { isOnFloor } from "../../../domain/battle/storeys";
import type { Household, PropDefinition } from "../../../domain/model/battlefield";
import type { LootDefinition } from "../../../domain/model/loot";
import { lootWorth } from "../../../domain/model/loot";
import type { RandomSource } from "../../../domain/ports/randomSource";
import { pickWeighted, rollBetween } from "../../../domain/ports/randomSource";
import { closesNoWay } from "./openWays";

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
    return homes.reduce<readonly Find[]>((lying, home) => [...lying, ...this.thingsIn(home, lying, ground, random)], []);
  }

  /** What lies in one house, beside all that lies in others already. */
  private thingsIn({ household, floors }: Home, elsewhere: readonly Find[], { board, space, wayIn, taken }: PlunderGround, random: RandomSource): readonly Find[] {
    const things: Find[] = [];
    const free = space.cells.filter((cell) => floors.some((floor) => isOnFloor(floor, cell)) && !taken.some((other) => space.sameCell(other, cell)) && !isInPassage(board, space, cell));
    const places = inAnyOrder(free, random).toSorted((one, other) => Number(isByWall(other, floors, space)) - Number(isByWall(one, floors, space)));
    for (let left = rollBetween(random, household.count.min, household.count.max); left > 0; left -= 1) {
      const lying = [...elsewhere, ...things].map(({ at }) => at);
      const at = places.find((place) => !lying.some((other) => space.sameCell(other, place)) && closesNoWay(place, wayIn, space, lying));
      const thing = at && this.thingAt(at, `find-${elsewhere.length + things.length + 1}`, household, random);
      if (thing) things.push(thing);
    }
    return things;
  }

  private thingAt(at: Point, id: string, { goods }: Household, random: RandomSource): Find | null {
    const { loot: lootId, amount: range } = pickWeighted(random, goods);
    const loot = this.loot.find((one) => one.id === lootId);
    const amount = range ? rollBetween(random, range.min, range.max) : 1;
    return loot?.carried ? { id, lootId, amount, name: loot.carried.name, propId: loot.carried.prop, bulk: loot.carried.bulk, worth: lootWorth(loot, amount), at, carrierId: null } : null;
  }
}

function inAnyOrder(cells: readonly Point[], random: RandomSource): readonly Point[] {
  return cells.map((cell) => ({ cell, turn: random.next() })).toSorted((one, other) => one.turn - other.turn).map(({ cell }) => cell);
}

/** Whether a cell of a floor is at its edge, with a wall to one side at least. */
function isByWall(cell: Point, floors: readonly Footprint[], space: GridSpace): boolean {
  const all = space.outline(cell).length;
  return space.neighbours(cell).filter((next) => floors.some((floor) => isOnFloor(floor, next)) && space.touches(cell, next)).length < all;
}
