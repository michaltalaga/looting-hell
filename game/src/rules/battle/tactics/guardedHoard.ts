import { goodsOf } from "../../../domain/battle/goods";
import type { Find } from "../../../domain/battle/plunder";
import type { PlunderGround, PlunderPlan } from "../../../domain/battle/ports/plunderPlan";
import type { Household } from "../../../domain/model/battlefield";
import type { LootDefinition } from "../../../domain/model/loot";
import type { RandomSource } from "../../../domain/ports/randomSource";
import { cellsRound, inAnyOrder, laidOut } from "./layingOut";

/** On how many cells round where a group stays its things may lie. */
const ROUND_A_GROUP = 19;

/** Those who keep watch have things of their own by them: shared out among their groups, each lying near where its group begins its round. */
export class GuardedHoard implements PlunderPlan {
  private readonly hoard: Household;
  private readonly loot: readonly LootDefinition[];

  constructor(hoard: Household, loot: readonly LootDefinition[]) {
    this.hoard = hoard;
    this.loot = loot;
  }

  finds(ground: PlunderGround, random: RandomSource): readonly Find[] {
    const { board, space, taken, watches } = ground;
    const places = watches.flatMap(({ round: [home] }) => (home ? [inAnyOrder(cellsRound(home, ROUND_A_GROUP, board, space, taken), random)] : []));
    if (places.length === 0) return [];
    return goodsOf(this.hoard, this.loot, random).reduce<readonly Find[]>((found, good, index) => {
      const lying = [...ground.lying, ...found.map(({ at }) => at)];
      return [...found, ...laidOut([good], places[index % places.length] ?? [], { ...ground, lying })];
    }, []);
  }
}
