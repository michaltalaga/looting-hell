import type { BattleEncounter } from "../contracts/battleEncounter";
import type { BattleReadyRoster } from "../contracts/battleReadyRoster";
import type { BattleReport } from "../contracts/battleReport";

/**
 * Something that turns a battle-ready roster into a battle report: the real battle
 * engine one day, a simulation until then. The encounter is the fight a mission leads
 * to, against its guards; without one, the source finds a rival itself.
 */
export interface BattleReportSource {
  fight(roster: BattleReadyRoster, encounter?: BattleEncounter): Promise<BattleReport>;
}
