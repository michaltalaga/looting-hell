import { BandCommander } from "../application/battle/tactics/commander/bandCommander";
import { playOut } from "../application/battle/tactics/playOut";
import type { TacticalController } from "../domain/battle/ports/tacticalController";
import type { BattleReportSource } from "../domain/ports/battleReportSource";
import { PACES } from "../rules/battle/tactics/paces";
import type { TacticsTerms } from "./openTactics";
import { openTactics } from "./openTactics";

/** The fastest pace there is: the same battle in fewer moments to work out. */
const PACE = PACES.reduce((one, other) => (other.speed > one.speed ? other : one));

/**
 * The turn-based battle played out by its real rules with nobody looking on, the band led by a commander of its own. An engine that
 * replaces this one gives such a source too, and whatever plays battles by the hundred goes on as before.
 */
export function playedOutBattles(terms: Omit<TacticsTerms, "roster" | "encounter" | "pace">, commander: TacticalController = new BandCommander()): BattleReportSource {
  return {
    async fight(roster, encounter) {
      const { session, sideId, rivalId, rivalPlayer, report } = openTactics({ ...terms, roster, ...(encounter ? { encounter } : {}), pace: () => PACE });
      playOut(session, { sideId, commander }, { sideId: rivalId, commander: rivalPlayer });
      return report(session.state, session.course);
    },
  };
}
