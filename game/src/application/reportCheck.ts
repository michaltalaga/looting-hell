import type { BattleReport } from "../domain/contracts/battleReport";
import type { Theme } from "../domain/model/theme";
import type { Warband } from "../domain/model/warband";

/** What is wrong with a battle report for this warband, or null if it can be recorded. */
export function reportProblem(report: BattleReport, warband: Warband, theme: Theme): string | null {
  if (!report.participants.some((participant) => participant.warbandId === warband.id)) {
    return "the warband did not take part";
  }
  const unknownFighter = report.fighters.find(
    (result) => result.warbandId === warband.id && !warband.fighters.some((f) => f.id === result.fighterId),
  );
  if (unknownFighter) return `unknown fighter "${unknownFighter.fighterId}"`;
  const unknownLoot = report.loot
    .flatMap((carried) => carried.items)
    .find((item) => !theme.loot.some((loot) => loot.id === item.lootId));
  if (unknownLoot) return `unknown loot "${unknownLoot.lootId}"`;
  return null;
}
