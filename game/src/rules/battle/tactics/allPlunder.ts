import type { Find } from "../../../domain/battle/plunder";
import type { PlunderGround, PlunderPlan } from "../../../domain/battle/ports/plunderPlan";
import type { RandomSource } from "../../../domain/ports/randomSource";

/** What there is to be taken by several plans at once, each laying out its own beside what lies there by those before it. */
export function allPlunder(...plans: readonly PlunderPlan[]): PlunderPlan {
  return {
    finds: (ground: PlunderGround, random: RandomSource) => plans.reduce<readonly Find[]>((found, plan) => [...found, ...plan.finds({ ...ground, lying: [...ground.lying, ...found.map(({ at }) => at)] }, random)], []),
  };
}
