import type { BattleReadyRoster } from "../contracts/battleReadyRoster";
import type { BattleReport } from "../contracts/battleReport";

/**
 * Something that turns a battle-ready roster into a battle report: the real battle
 * engine one day, a simulation until then.
 */
export interface BattleReportSource {
  fight(roster: BattleReadyRoster): Promise<BattleReport>;
}
