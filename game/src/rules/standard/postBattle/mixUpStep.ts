import { updateFighterAftermath } from "../../../domain/model/aftermath";
import type { Fighter } from "../../../domain/model/fighter";
import { isRecovering } from "../../../domain/model/fighter";
import { WRONG_PATIENT } from "../../../domain/model/mixUp";
import { swappedIn } from "../../../domain/model/warband";
import { pickFrom } from "../../../domain/ports/randomSource";
import type { PostBattleContext, PostBattleStep } from "../../../domain/rules/postBattle";
import { happened } from "../../../domain/rules/postBattle";
import type { MusterRules } from "../../../domain/rules/ruleset";

/** The bearers may take one of the enemy's wounded for one of the band's: that one is put to bed in camp, and the fighter in hell. Only after a battle won, when the enemy lies about too, and only while somebody is left who can go and fetch them. */
export class MixUpStep implements PostBattleStep {
  readonly id = "mixUp";

  private readonly muster: Pick<MusterRules, "isEligible">;

  constructor(muster: Pick<MusterRules, "isEligible">) {
    this.muster = muster;
  }

  apply(context: PostBattleContext): PostBattleContext {
    const patients = this.woundedJustNow(context);
    const foes = foesLikeThem(context);
    if (!this.canHappen(context) || patients.length === 0 || foes.length === 0) return context;
    const { id: fighterId } = pickFrom(context.random, patients);
    const foe = pickFrom(context.random, foes);
    const aftermath = updateFighterAftermath(context.aftermath, fighterId, (entry) => ({ ...entry, swappedFor: foe }));
    return happened({ ...context, aftermath }, { type: "fighterSwapped", fighterId, foe });
  }

  private canHappen({ aftermath, campaign, hasDrollery }: PostBattleContext): boolean {
    const { warband } = campaign;
    return hasDrollery(WRONG_PATIENT, campaign) && aftermath.outcome === "won" && !swappedIn(warband) && warband.fighters.some((fighter) => this.muster.isEligible(fighter));
  }

  private woundedJustNow({ aftermath, campaign: { warband } }: PostBattleContext): readonly Fighter[] {
    const hurt = new Set(aftermath.fighters.filter(({ injuryId }) => injuryId !== null).map(({ fighterId }) => fighterId));
    return warband.fighters.filter((fighter) => hurt.has(fighter.id) && isRecovering(fighter));
  }
}

/** The kinds of the mission's guards that somebody in a hurry may take for one of the band. */
function foesLikeThem({ mission, theme }: PostBattleContext): readonly string[] {
  const guards = mission?.guards.groups.map(({ foe }) => foe) ?? [];
  return (theme.mixUp?.foes ?? []).filter((foe) => guards.includes(foe));
}
