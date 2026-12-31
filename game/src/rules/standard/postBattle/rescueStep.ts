import { isMissionDone } from "../../../domain/model/aftermath";
import { swappedIn } from "../../../domain/model/warband";
import type { PostBattleContext, PostBattleStep } from "../../../domain/rules/postBattle";
import { happened } from "../../../domain/rules/postBattle";

/** A mission to bring home a fighter from a bed in hell has them home once it is done. */
export class RescueStep implements PostBattleStep {
  readonly id = "rescue";

  apply(context: PostBattleContext): PostBattleContext {
    const { mission, aftermath, campaign } = context;
    const patient = mission?.rescue ? swappedIn(campaign.warband) : undefined;
    if (!patient) return context;
    const told = { ...context, aftermath: { ...aftermath, patient: { fighterId: patient.id, name: patient.name } } };
    return isMissionDone(aftermath) ? happened(told, { type: "fighterFetched", fighterId: patient.id }) : told;
  }
}
