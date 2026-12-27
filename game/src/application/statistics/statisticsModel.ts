import type { CampaignStep } from "../../domain/chronicle";
import type { BattleOutcome } from "../../domain/model/aftermath";
import type { FundsReason } from "../../domain/model/campaign";
import { findRecruit } from "../../domain/model/warband";
import type { CampaignContext } from "../campaignContext";
import { warbandTypeOf } from "../campaignContext";
import { figureInBand } from "../figures";
import type { ChampionModel, DeedsRowModel, StatisticsModel, StatisticsSheetModel, TallyModel } from "./statisticsViewModel";
import type { ActionModel } from "../view/viewModel";
import { duration, improvementName, missionName, money, plural, signedMoney } from "../view/words";
import type { Deeds } from "./battleDeeds";
import { together } from "./battleDeeds";
import type { BattleStatistics, CampaignStatistics, FighterStatistics, Purchases } from "./campaignStatistics";
import { campaignStatistics } from "./campaignStatistics";

/** What the statistics are shown of: a battle, by the step it was recorded in, the last one fought, or the whole campaign. */
export type StatisticsOf = number | "last" | "campaign";

const PERCENT = 100;
const NOTHING = "—";
const OUTCOMES: Readonly<Record<BattleOutcome, string>> = { won: "Won", lost: "Lost", draw: "Drew" };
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

/** The statistics as a sheet to read, with the battles to choose from beside it; before the campaign's steps have come, there is nothing on it yet. */
export function statisticsModel(steps: readonly CampaignStep[] | null, of: StatisticsOf, warbandTypeId: string, context: CampaignContext): StatisticsModel {
  const shown = steps && campaignStatistics(steps);
  const battle = shown && battleOf(shown, of);
  return {
    heading: "Statistics",
    warbandType: warbandTypeId,
    close: { label: "Close", intent: { type: "closeStatistics" }, enabled: true, reason: null },
    choices: shown
      ? [
        { label: "The whole campaign", detail: battlesCounted(shown), outcome: null, isShown: !battle, intent: { type: "showStatistics", of: "campaign" } },
        ...shown.battles.toReversed().map((each) => ({ label: nameOf(each, context), detail: OUTCOMES[each.aftermath.outcome], outcome: each.aftermath.outcome, isShown: each === battle, intent: { type: "showStatistics", of: each.step } as const })),
      ]
      : [],
    sheet: shown && (battle ? battleSheet(battle, warbandTypeId, context) : campaignSheet(shown, warbandTypeId, context)),
  };
}

/** What opens the statistics of the last battle, on the screen after it. */
export const SHOW_LAST_BATTLE: ActionModel = { label: "Statistics of this battle", intent: { type: "showStatistics", of: "last" }, enabled: true, reason: null };

function battleOf({ battles }: CampaignStatistics, of: StatisticsOf): BattleStatistics | null {
  if (of === "campaign") return null;
  return (of === "last" ? battles.at(-1) : battles.find(({ step }) => step === of)) ?? null;
}

function campaignSheet(all: CampaignStatistics, warbandTypeId: string, context: CampaignContext): StatisticsSheetModel {
  const deeds = allDeeds(all.fighters);
  const fell = all.battles.reduce((sum, battle) => sum + fallenIn(battle), 0);
  const unnoted = all.battles.filter(({ noted }) => !noted).length;
  const bought = [timesIn(all.hired), timesIn(all.raised), timesIn(all.healed)] as const;
  return {
    title: "The whole campaign",
    subtitle: battlesCounted(all),
    tallies: [
      { label: "Played", value: duration(all.seconds), note: all.timedSince === null ? null : `since ${COUNTED_FROM.format(all.timedSince)}` },
      ...inBattle(deeds, unnoted < all.battles.length),
      { label: "Felled", value: String(deeds.felled), note: `${fell} of yours fell, ${all.died} died` },
      { label: "Bought", value: String(bought[0] + bought[1] + bought[2]), note: "times, all told" },
    ],
    ...ranked(all.fighters, warbandTypeId, context),
    purchases: [
      { label: "Fighters", of: all.hired, detail: listed(all.hired, (id) => findRecruit(warbandTypeOf(context, warbandTypeId), id)?.name ?? id) },
      { label: "Buildings and their levels", of: all.raised, detail: listed(all.raised, (id) => improvementName(context, id)) },
      { label: "Healing", of: all.healed, detail: plural(bought[2], "wound healed", "wounds healed") },
    ].filter((row) => timesIn(row.of) > 0).map(({ label, of, detail }) => ({ label, detail, amount: money(of.cost, context) })),
    funds: [...all.funds].filter(([, amount]) => amount !== 0).toSorted(([, a], [, b]) => b - a).map(([reason, amount]) => ({ label: REASONS[reason], detail: "", amount: signedMoney(amount, context) })),
    note: uncounted(all.battlesBefore, unnoted),
  };
}

function battleSheet(battle: BattleStatistics, warbandTypeId: string, context: CampaignContext): StatisticsSheetModel {
  const { aftermath, seconds, noted, fighters } = battle;
  const deeds = allDeeds(fighters);
  return {
    title: nameOf(battle, context),
    subtitle: `${OUTCOMES[aftermath.outcome]} against ${aftermath.opponentName}`,
    tallies: [
      { label: "Played", value: seconds === null ? NOTHING : duration(seconds), note: plural(aftermath.rounds, "round", "rounds") },
      ...inBattle(deeds, noted),
      { label: "Felled", value: noted ? String(deeds.felled) : NOTHING, note: `${fallenIn(battle)} of your ${fighters.length} fell` },
      { label: "Walked", value: noted ? String(deeds.walked) : NOTHING, note: "hexes" },
    ],
    ...ranked(fighters, warbandTypeId, context),
    purchases: [],
    funds: [],
    note: noted ? null : "A quick battle: nobody saw who did what.",
  };
}

/** Attacks and damage, wherever they were noted. */
function inBattle({ attacks, hits, criticals, damage, suffered }: Deeds, noted: boolean): readonly TallyModel[] {
  if (!noted) return [{ label: "Attacks", value: NOTHING, note: null }, { label: "Damage dealt", value: NOTHING, note: null }];
  const hitting = attacks === 0 ? "none yet" : `${Math.round((hits / attacks) * PERCENT)}% hit, ${criticals} critical`;
  return [{ label: "Attacks", value: String(attacks), note: hitting }, { label: "Damage dealt", value: String(damage), note: `${suffered} taken` }];
}

/** Everyone who fought, whoever dealt the most damage first, and that one on their own. */
function ranked(fighters: readonly FighterStatistics[], warbandTypeId: string, context: CampaignContext): Pick<StatisticsSheetModel, "champion" | "fighters"> {
  const inOrder = fighters.filter(isNoted).toSorted((a, b) => b.deeds.damage - a.deeds.damage || b.deeds.felled - a.deeds.felled || b.battles - a.battles);
  const [first] = inOrder;
  const most = first?.deeds.damage ?? 0;
  return { champion: first && most > 0 ? championOf(first, warbandTypeId, context) : null, fighters: inOrder.map((fighter) => rowOf(fighter, most)) };
}

/** A fighter of whose blows something was noted. */
type Noted = FighterStatistics & { readonly deeds: Deeds };

function isNoted(fighter: FighterStatistics): fighter is Noted {
  return fighter.deeds !== null;
}

function allDeeds(fighters: readonly FighterStatistics[]): Deeds {
  return together(fighters.filter(isNoted).map(({ deeds }) => deeds));
}

function championOf({ name, recruitId, leadsAs, lastingInjuries, deeds }: Noted, warbandTypeId: string, context: CampaignContext): ChampionModel {
  const figure = figureInBand(name, { recruitId, ...(leadsAs === undefined ? {} : { leadsAs }) }, warbandTypeOf(context, warbandTypeId));
  return { title: "Most damage", name, recruitId, lastingInjuries, figure, damage: `${deeds.damage} damage`, detail: deeds.felled > 0 ? plural(deeds.felled, "enemy felled", "enemies felled") : null };
}

function rowOf({ fighterId, name, deeds, battles }: Noted, most: number): DeedsRowModel {
  const { attacks, hits, damage, felled, suffered, walked } = deeds;
  return {
    fighterId,
    name,
    damage,
    share: most === 0 ? 0 : damage / most,
    detail: [...(felled > 0 ? [`felled ${felled}`] : []), `${hits} of ${attacks} attacks hit`, `took ${suffered}`, `walked ${plural(walked, "hex", "hexes")}`, ...(battles > 1 ? [`${battles} battles`] : [])].join(" · "),
  };
}

function nameOf({ aftermath: { missionId, opponentName } }: BattleStatistics, context: CampaignContext): string {
  return missionId ? missionName(context, missionId) : opponentName;
}

function battlesCounted({ battles }: CampaignStatistics): string {
  const count = (outcome: BattleOutcome) => battles.filter(({ aftermath }) => aftermath.outcome === outcome).length;
  if (battles.length === 0) return "No battles yet";
  return [`${plural(battles.length, "battle", "battles")}: ${count("won")} won`, `${count("lost")} lost`, ...(count("draw") > 0 ? [`${count("draw")} drawn`] : [])].join(", ");
}

function fallenIn({ aftermath }: BattleStatistics): number {
  return aftermath.fighters.filter(({ takenOutBy }) => takenOutBy !== null).length;
}

function timesIn({ times }: Purchases): number {
  return [...times.values()].reduce((sum, count) => sum + count, 0);
}

/** What was bought and how often, the most often first, such as "Rioter ×3, Trull ×1". */
function listed({ times }: Purchases, named: (id: string) => string): string {
  return [...times].toSorted(([, a], [, b]) => b - a).map(([id, count]) => `${named(id)} ×${count}`).join(", ");
}

/** Which battles tell less than the rest, if any. */
function uncounted(before: number, unnoted: number): string | null {
  const parts = [
    ...(before > 0 ? [`${plural(before, "battle", "battles")} fought before anything was counted`] : []),
    ...(unnoted > 0 ? [`the blows of ${plural(unnoted, "battle", "battles")} that nobody noted, such as quick ones`] : []),
  ];
  return parts.length > 0 ? `Not counted: ${parts.join(", and ")}.` : null;
}
