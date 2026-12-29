import { METRES_A_STEP } from "../../domain/battle/point";
import type { BattleOutcome } from "../../domain/model/aftermath";
import type { FundsReason } from "../../domain/model/campaign";
import { findRecruit } from "../../domain/model/warband";
import type { CampaignContext } from "../campaignContext";
import { warbandTypeOf } from "../campaignContext";
import { counted, duration, improvementName, money, plural, signedMoney } from "../presenters/words";
import type { DeedsRowModel, StatisticsPartModel, StatisticsSheetModel } from "../view/statisticsViewModel";
import { fallenIn } from "./battleSheet";
import type { CampaignStatistics, FighterStatistics, Purchases } from "./campaignStatistics";
import { allDeeds, BETWEEN, blowTallies, championAmong, dealtBy, didIn, ranked } from "./deedsModel";

const NOTHING = "—";
const REASONS: Readonly<Record<FundsReason, string>> = {
  prize: "Missions' prizes",
  loot: "Loot",
  underdog: "Against the odds",
  wages: "Wages",
  upkeep: "Upkeep",
  hire: "Fighters hired",
  raise: "Buildings",
  salvage: "Buildings torn down",
  heal: "Healing",
  grant: "Added in debug mode",
};
const COUNTED_FROM = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });

export function campaignSheet(all: CampaignStatistics, warbandTypeId: string, context: CampaignContext): StatisticsSheetModel {
  const deeds = allDeeds(all.fighters);
  const fell = all.battles.reduce((sum, battle) => sum + fallenIn(battle), 0);
  const unnoted = all.battles.filter(({ noted }) => !noted).length;
  const noted = all.fighters.filter((fighter) => fighter.deeds !== null);
  return {
    title: "The whole campaign",
    subtitle: battlesCounted(all),
    tallies: [
      { label: "Played", value: duration(all.seconds), note: all.timedSince === null ? null : `since ${COUNTED_FROM.format(all.timedSince)}` },
      ...(unnoted < all.battles.length ? blowTallies(deeds) : [{ label: "Attacks", value: NOTHING, note: null }, { label: "Damage dealt", value: NOTHING, note: null }]),
      { label: "Felled", value: String(deeds.felled), note: `${fell} of yours fell, ${all.died} died` },
      { label: "Bought", value: String([all.hired, all.raised, all.healed].reduce((sum, bought) => sum + timesIn(bought), 0)), note: "times, all told" },
    ],
    champion: championAmong(noted, warbandTypeId, context),
    fightersLabel: "Who did what",
    fighters: ranked(noted).map((fighter) => rowOf(fighter, noted)),
    parts: [bought(all, warbandTypeId, context), funds(all, context)].filter(({ rows }) => rows.length > 0),
    folds: true,
    note: uncounted(all.battlesBefore, unnoted),
  };
}

/** "4 battles: 3 won, 1 lost". */
export function battlesCounted({ battles }: CampaignStatistics): string {
  const count = (outcome: BattleOutcome) => battles.filter(({ aftermath }) => aftermath.outcome === outcome).length;
  if (battles.length === 0) return "No battles yet";
  return [`${plural(battles.length, "battle", "battles")}: ${count("won")} won`, `${count("lost")} lost`, ...(count("draw") > 0 ? [`${count("draw")} drawn`] : [])].join(", ");
}

function rowOf(fighter: FighterStatistics, among: readonly FighterStatistics[]): DeedsRowModel {
  const { fighterId, name, deeds, battles } = fighter;
  return { fighterId, name, dealt: dealtBy(fighter, among), details: [[...(deeds ? [...didIn(deeds), `walked ${Math.round(deeds.walked * METRES_A_STEP)} m`] : []), ...(battles > 1 ? [`${battles} battles`] : [])].join(BETWEEN)], fell: null };
}

function bought({ hired, raised, healed }: CampaignStatistics, warbandTypeId: string, context: CampaignContext): StatisticsPartModel {
  const rows = [
    { label: "Fighters", of: hired, detail: mostOften(hired, (id) => findRecruit(warbandTypeOf(context, warbandTypeId), id)?.name ?? id) },
    { label: "Buildings and their levels", of: raised, detail: mostOften(raised, (id) => improvementName(context, id)) },
    { label: "Healing", of: healed, detail: plural(timesIn(healed), "wound healed", "wounds healed") },
  ];
  return { label: "What was bought", rows: rows.filter(({ of }) => timesIn(of) > 0).map(({ label, of, detail }) => ({ label, detail, amount: money(of.cost, context) })) };
}

function funds({ funds: all }: CampaignStatistics, context: CampaignContext): StatisticsPartModel {
  const moved = [...all].filter(([, amount]) => amount !== 0).toSorted(([, a], [, b]) => b - a);
  return { label: "Gold in and out", rows: moved.map(([reason, amount]) => ({ label: REASONS[reason], detail: "", amount: signedMoney(amount, context) })) };
}

function timesIn({ times }: Purchases): number {
  return [...times.values()].reduce((sum, count) => sum + count, 0);
}

/** What was bought and how often, the most often first. */
function mostOften({ times }: Purchases, named: (id: string) => string): string {
  return counted([...times].toSorted(([, a], [, b]) => b - a).map(([id, count]) => [named(id), count]));
}

/** Which battles tell less than the rest, if any. */
function uncounted(before: number, unnoted: number): string | null {
  const parts = [
    ...(before > 0 ? [`${plural(before, "battle", "battles")} fought before anything was counted`] : []),
    ...(unnoted > 0 ? [`the blows of ${plural(unnoted, "battle", "battles")} that nobody noted, such as quick ones`] : []),
  ];
  return parts.length > 0 ? `Not counted: ${parts.join(", and ")}.` : null;
}
