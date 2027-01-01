import { changed } from "../../../balance/changes/change.ts";
import { crewOf } from "../../../balance/crew/crew.ts";
import { lootingHellWorld } from "../../../balance/lootingHellWorld.ts";
import { jobPlayer } from "../../../balance/play/playJob.ts";
import type { WorldWith } from "../../../balance/play/world.ts";
import type { Theme } from "../../../src/domain/model/theme";
import type { BattleReportSource } from "../../../src/domain/ports/battleReportSource";
import type { RandomSource } from "../../../src/domain/ports/randomSource";
import { SimulatedBattle } from "../../../src/infrastructure/battle/simulatedBattle";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { SIX_START } from "../support/fixtures";

/** The game with another engine in place of the turn-based battle, a quick one unless told otherwise, and the tests' own band: nothing else of the simulator is told of it. */
export const worldFoughtBy = (engine: (theme: Theme, random: RandomSource) => BattleReportSource = (theme, random) => new SimulatedBattle(theme, random)): WorldWith => (changes) => ({ ...lootingHellWorld(changes), start: SIX_START, battles: (random) => engine(changed(LOOTING_HELL, changes), random) });

export const quickWorld = worldFoughtBy();
/** Somebody who plays one job after another right here. */
export const quickCrew = crewOf([jobPlayer(quickWorld)]);

/** An engine that decides every battle the same way: the quick one's report with the winner, and who fell, put otherwise. */
export const decided = (isWon: boolean, falls: boolean) => worldFoughtBy((theme, random): BattleReportSource => ({
  async fight(roster, encounter) {
    const report = await new SimulatedBattle(theme, random).fight(roster, encounter);
    const own = new Set(roster.fighters.map(({ id }) => id));
    const winner = report.participants.find(({ fighterIds }) => fighterIds.some((id) => own.has(id)) === isWon);
    return { ...report, winnerWarbandId: winner?.warbandId ?? null, loot: isWon ? report.loot : [], fighters: report.fighters.map((fighter) => ({ ...fighter, takenOut: falls && own.has(fighter.fighterId) ? { by: "the enemy" } : null })) };
  },
}));
