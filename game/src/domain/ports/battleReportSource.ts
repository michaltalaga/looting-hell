import type { BattleOpposition, BattleReadyRoster } from "../contracts/battleReadyRoster";
import type { BattleReport } from "../contracts/battleReport";

/**
 * Something that turns a battle-ready roster into a battle report: the real battle
 * engine one day, a simulation until then. The opposition is who stands against it,
 * such as a mission's guards; without one, the source finds a rival itself.
 */
export interface BattleReportSource {
  fight(roster: BattleReadyRoster, opposition?: BattleOpposition): Promise<BattleReport>;
}
