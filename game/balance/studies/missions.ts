import type { CampaignContext } from "../../src/application/campaignContext.ts";
import { mean, sum } from "../numbers/ranges.ts";
import type { Gold, MissionTale } from "../play/job.ts";
import type { Practice } from "../player/practice.ts";
import { expects } from "../player/practice.ts";
import { goldOnAverage } from "./campaigns.ts";

/** How a mission does beside the others: how strong a team it takes, and what comes of it in campaigns. */
export interface MissionStudy {
  readonly missionId: string;
  readonly name: string;
  /** How many usual fighters win it every other time, and nine times in ten. */
  readonly takes: { readonly even: number; readonly surely: number };
  /** The share of all missions gone on that were this one. */
  readonly chosen: number;
  /** What came of it; null when nobody went. */
  readonly went: { readonly won: number; readonly teamSize: number; readonly fell: number; readonly died: number; readonly gold: Gold; readonly left: number } | null;
}

const SURELY = 0.9;

/** How the missions on offer compare, by what was learned of each and by those of campaigns, where the player picks them. `lossOf` is what a death takes from the band. */
export function studyMissions(context: CampaignContext, warbandId: string, practice: Practice, gone: readonly MissionTale[], lossOf: (typeId: string) => number): readonly MissionStudy[] {
  return context.missions.everyMissionFor(warbandId).map(({ id, name }) => {
    const tales = gone.filter(({ missionId }) => missionId === id);
    return {
      missionId: id,
      name,
      takes: { even: practice.guards[id] ?? 0, surely: strengthFor(practice, id, SURELY) },
      chosen: tales.length / Math.max(1, gone.length),
      went: tales.length === 0
        ? null
        : {
          won: mean(tales.map(({ isWon }) => (isWon ? 1 : 0))),
          teamSize: mean(tales.map(({ team }) => team.length)),
          fell: mean(tales.map(({ team }) => team.filter(({ fell }) => fell).length)),
          died: mean(tales.map(({ team }) => team.filter(({ died }) => died).length)),
          gold: goldOnAverage(tales.map(({ gold }) => gold)),
          left: mean(tales.map((tale) => leftOf(tale, lossOf))),
        },
    };
  });
}

/** The gold that is left of a mission, once wages, healing and the dead are paid for. `lossOf` is what a death takes from the band. */
export function leftOf({ gold, team, healing }: MissionTale, lossOf: (typeId: string) => number): number {
  return sum(Object.values(gold)) - healing - sum(team.filter(({ died }) => died).map(({ typeId }) => lossOf(typeId)));
}

/** How strong a team has to be to win so often. */
function strengthFor(practice: Practice, missionId: string, chance: number): number {
  let [low, high] = [0, 1000];
  while (high - low > 0.01) {
    const middle = (low + high) / 2;
    if (expects(practice, missionId, middle).winning < chance) low = middle;
    else high = middle;
  }
  return high;
}
