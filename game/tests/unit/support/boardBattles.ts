import type { BattleReport } from "../../../src/domain/contracts/battleReport";
import type { BattleReportSource } from "../../../src/domain/ports/battleReportSource";
import type { RandomSource } from "../../../src/domain/ports/randomSource";
import { composeTactics } from "../../../src/composition/composeTactics";
import { SeededRandom } from "../../../src/infrastructure/random/seededRandom";
import { begin, playOn, RecordingTacticalView } from "./playedBattle";

const SEEDS = 1_000_000;

/** Missions fought turn by turn to the end, the player's side too played by the computer. */
export const playedOnBoard = (random: RandomSource): BattleReportSource => ({
  fight: (roster, encounter) =>
    new Promise<BattleReport>((resolve) => {
      const { battle } = composeTactics({ roster, ...(encounter ? { encounter } : {}), view: new RecordingTacticalView(), random: new SeededRandom(Math.floor(random.next() * SEEDS)), finish: resolve });
      battle.start();
      begin(battle);
      playOn(battle);
      battle.handle({ type: "leave" });
    }),
});
