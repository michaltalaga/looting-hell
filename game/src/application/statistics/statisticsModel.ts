import type { CampaignStep } from "../../domain/chronicle";
import type { CampaignContext } from "../campaignContext";
import type { StatisticsChoiceModel, StatisticsModel } from "../view/statisticsViewModel";
import type { ActionModel } from "../view/viewModel";
import { battleName, battleSheet, OUTCOMES } from "./battleSheet";
import { battlesCounted, campaignSheet } from "./campaignSheet";
import type { BattleStatistics, CampaignStatistics } from "./campaignStatistics";
import { campaignStatistics } from "./campaignStatistics";

/** What the statistics are shown of: a battle, by the step it was recorded in, the last one fought, or the whole campaign. */
export type StatisticsOf = number | "last" | "campaign";

const FOUGHT_AT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/**
 * The statistics as a sheet to read, with the battles to choose from beside it; the last battle is shown on its own, to
 * a player who has just fought it. Before the campaign's steps have come, there is nothing on it yet.
 */
export function statisticsModel(steps: readonly CampaignStep[] | null, of: StatisticsOf, warbandTypeId: string, context: CampaignContext): StatisticsModel {
  const all = steps && campaignStatistics(steps);
  const battle = all && battleOf(all, of);
  const isAlone = battle !== null && of === "last";
  return {
    heading: "Statistics",
    warbandType: warbandTypeId,
    close: { label: "Close", intent: { type: "closeStatistics" }, enabled: true, reason: null },
    choices: all && !isAlone ? choicesOf(all, battle, context) : [],
    sheet: all && (battle ? battleSheet(battle, warbandTypeId, context) : campaignSheet(all, warbandTypeId, context)),
  };
}

/** What opens the statistics of the last battle, on the screen after it. */
export const SHOW_LAST_BATTLE: ActionModel = { label: "Statistics of this battle", intent: { type: "showStatistics", of: "last" }, enabled: true, reason: null };

function battleOf({ battles }: CampaignStatistics, of: StatisticsOf): BattleStatistics | null {
  if (of === "campaign") return null;
  return (of === "last" ? battles.at(-1) : battles.find(({ step }) => step === of)) ?? null;
}

/** The whole campaign, and each of its battles, the latest first. */
function choicesOf(all: CampaignStatistics, shown: BattleStatistics | null, context: CampaignContext): readonly StatisticsChoiceModel[] {
  return [
    { label: "The whole campaign", detail: battlesCounted(all), outcome: null, isShown: !shown, intent: { type: "showStatistics", of: "campaign" } },
    ...all.battles.toReversed().map((battle): StatisticsChoiceModel => {
      const { step, at, aftermath: { outcome } } = battle;
      return { label: battleName(battle, context), detail: `${OUTCOMES[outcome]} · ${FOUGHT_AT.format(at)}`, outcome, isShown: battle === shown, intent: { type: "showStatistics", of: step } };
    }),
  ];
}
