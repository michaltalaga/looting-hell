import type { BattleEncounter } from "../contracts/battleEncounter";
import type { BattleReadyRoster } from "../contracts/battleReadyRoster";
import type { BattleReport } from "../contracts/battleReport";

/**
 * Something that turns a battle-ready roster into a battle report: the real battle
 * engine one day, a simulation until then. The encounter is the fight a mission leads
 * to, against its guards; without one, the source finds a rival itself.
 */
export interface BattleReportSource {
  /** `opens`: when the player has seen all that comes before the battle; one they see is made ready meanwhile, out of sight. At once where there is nothing before it. */
  fight(roster: BattleReadyRoster, encounter?: BattleEncounter, opens?: Promise<void>): Promise<BattleReport>;
}
