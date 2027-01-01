import { updateFighterAftermath } from "../../../domain/model/aftermath";
import type { StatDefinition } from "../../../domain/model/stats";
import { findFighter } from "../../../domain/model/warband";
import { rollBetween } from "../../../domain/ports/randomSource";
import { injured } from "../../../domain/rules/injuries";
import type { PostBattleContext, PostBattleStep } from "../../../domain/rules/postBattle";
import { happened } from "../../../domain/rules/postBattle";
import type { TakenOut } from "../../../domain/contracts/battleReport";
import type { InjuryDefinition } from "../../../domain/rules/ruleset";
import type { InjuryTableEntry } from "../injuries";
import { borne, INJURY_ROLL_SIDES, injuryForRoll } from "../injuries";

/** Rolls on the injury table for every fighter of the warband who was taken out, unless the report has settled what it did to them, or the mission is one that everybody gets over. */
export class InjuryStep implements PostBattleStep {
  readonly id = "injuries";

  private readonly table: readonly InjuryTableEntry[];
  private readonly stats: readonly StatDefinition[];

  constructor(table: readonly InjuryTableEntry[], stats: readonly StatDefinition[]) {
    this.table = table;
    this.stats = stats;
  }

  apply(context: PostBattleContext): PostBattleContext {
    const own = context.report.fighters.filter((result) => result.warbandId === context.campaign.warband.id);
    return own.reduce((current, { fighterId, takenOut }) => (takenOut ? this.injure(current, fighterId, takenOut) : current), context);
  }

  private injure(context: PostBattleContext, fighterId: string, takenOut: TakenOut): PostBattleContext {
    const fighter = findFighter(context.campaign.warband, fighterId);
    if (!fighter) return context;
    const injury = this.settled(takenOut) ?? this.gotOver(context) ?? injuryForRoll(this.table, borne(rollBetween(context.random, 1, INJURY_ROLL_SIDES), fighter.stats));
    const aftermath = updateFighterAftermath(context.aftermath, fighterId, (entry) => ({
      ...entry,
      injuryId: injury.id,
      died: injury.outcome.kind === "dead",
    }));
    return happened({ ...context, aftermath }, ...injured(fighter, injury, this.stats));
  }

  private gotOver({ mission }: PostBattleContext): InjuryDefinition | undefined {
    return mission?.fallenRecover ? this.table.find(({ injury }) => injury.outcome.kind === "recovered")?.injury : undefined;
  }

  private settled({ injuryId }: TakenOut): InjuryDefinition | undefined {
    return this.table.find(({ injury }) => injury.id === injuryId)?.injury;
  }
}
