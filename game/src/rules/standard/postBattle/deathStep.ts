import { updateFighterAftermath } from "../../../domain/model/aftermath";
import type { Death } from "../../../domain/model/death";
import { UNSEEN } from "../../../domain/model/death";
import type { WayToDie } from "../../../domain/rules/deaths";
import { deathsIn } from "../../../domain/rules/deaths";
import type { PostBattleContext, PostBattleStep } from "../../../domain/rules/postBattle";

const NOBODY_SAW: Death = { kind: UNSEEN, of: {} };

/** Says of everybody who died how they did, by what happened in the battle; of a battle nobody saw, there is nothing more to say. */
export class DeathStep implements PostBattleStep {
  readonly id = "deaths";

  private readonly ways: readonly WayToDie[];

  constructor(ways: readonly WayToDie[]) {
    this.ways = ways;
  }

  apply(context: PostBattleContext): PostBattleContext {
    const ids = context.aftermath.fighters.filter(({ died }) => died).map(({ fighterId }) => fighterId);
    if (ids.length === 0) return context;
    const { course } = context.report;
    const deaths = course ? deathsIn(course, ids, this.ways) : new Map<string, Death>();
    const aftermath = ids.reduce((so, id) => updateFighterAftermath(so, id, (entry) => ({ ...entry, death: deaths.get(id) ?? NOBODY_SAW })), context.aftermath);
    return { ...context, aftermath };
  }
}
