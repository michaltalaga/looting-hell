import type { BattleReport } from "../domain/contracts/battleReport";
import type { Warband } from "../domain/model/warband";
import type { CampaignContext } from "./campaignContext";

/** What is wrong with a battle report for this warband, or null if it can be recorded. */
export function reportProblem(report: BattleReport, warband: Warband, { theme, ruleset }: Pick<CampaignContext, "theme" | "ruleset">): string | null {
  if (!report.participants.some((participant) => participant.warbandId === warband.id)) {
    return "the warband did not take part";
  }
  const unknownFighter = report.fighters.find((result) => result.warbandId === warband.id && !warband.fighters.some((f) => f.id === result.fighterId));
  if (unknownFighter) return `unknown fighter "${unknownFighter.fighterId}"`;
  const unknownInjury = report.fighters.map(({ takenOut }) => takenOut?.injuryId).find((injuryId) => injuryId !== undefined && !ruleset.injuries.some(({ id }) => id === injuryId));
  if (unknownInjury) return `unknown injury "${unknownInjury}"`;
  const unknownLoot = report.loot
    .flatMap((carried) => carried.items)
    .find((item) => !theme.loot.some((loot) => loot.id === item.lootId));
  if (unknownLoot) return `unknown loot "${unknownLoot.lootId}"`;
  return null;
}
