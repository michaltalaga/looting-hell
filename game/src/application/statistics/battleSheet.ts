import type { AftermathRecord, BattleOutcome, FighterAftermath } from "../../domain/model/aftermath";
import type { CampaignContext } from "../campaignContext";
import { clientModel } from "../presenters/clientModel";
import { lootLine } from "../presenters/lootLine";
import { duration, injuryName, missionName, money, plural, signed, signedMoney, statLabel, uncapitalised } from "../presenters/words";
import type { DeedsRowModel, StatisticsPartModel, StatisticsSheetModel, SumRowModel, TallyModel } from "../view/statisticsViewModel";
import type { Enemy } from "./battleDeeds";
import type { BattleStatistics, FighterStatistics } from "./campaignStatistics";
import { allDeeds, BETWEEN, blowTallies, championAmong, dealtBy, didIn, ranked } from "./deedsModel";

export const OUTCOMES: Readonly<Record<BattleOutcome, string>> = { won: "Won", lost: "Lost", draw: "Drew" };
const AGAINST: Readonly<Record<BattleOutcome, string>> = { won: "Won against", lost: "Lost to", draw: "Drew with" };

/** All there is to tell of one battle: who fought and what became of them, whom they fought, and what it brought. */
export function battleSheet(battle: BattleStatistics, warbandTypeId: string, context: CampaignContext): StatisticsSheetModel {
  const { aftermath, noted, falls, fighters } = battle;
  return {
    title: battleName(battle, context),
    subtitle: `${AGAINST[aftermath.outcome]} ${aftermath.opponentName}`,
    tallies: [...(noted ? foughtTallies(battle) : toldTallies(aftermath)), { label: "Gained", value: money(aftermath.fundsGained, context), note: null }],
    champion: championAmong(fighters, warbandTypeId, context),
    fightersLabel: "Who fought",
    fighters: ranked(fighters).map((fighter) => rowOf(fighter, battle, context)),
    parts: [...(falls ? [{ label: "Whom you fought", rows: enemyRows(falls.enemies) }] : []), brought(aftermath, context)].filter(({ rows }) => rows.length > 0),
    folds: false,
    note: noted ? null : "Nobody counted the blows of this battle: it was a quick one, or fought before they were counted.",
  };
}

/** What a battle goes by: its mission, or whom it was against. */
export function battleName({ aftermath: { missionId, opponentName } }: BattleStatistics, context: CampaignContext): string {
  return missionId ? missionName(context, missionId) : opponentName;
}

/** How many of the band fell. */
export function fallenIn({ aftermath }: Pick<BattleStatistics, "aftermath">): number {
  return aftermath.fighters.filter(({ takenOutBy }) => takenOutBy !== null).length;
}

/** The numbers of a battle whose blows were noted. */
function foughtTallies(battle: BattleStatistics): readonly TallyModel[] {
  const { aftermath, seconds, fighters } = battle;
  const deeds = allDeeds(fighters);
  const rounds = plural(aftermath.rounds, "round", "rounds");
  return [
    seconds === null ? { label: "Rounds", value: String(aftermath.rounds), note: null } : { label: "Played", value: duration(seconds), note: rounds },
    ...blowTallies(deeds),
    { label: "Felled", value: String(deeds.felled), note: `${fallenIn(battle)} of your ${fighters.length} fell` },
  ];
}

/** What is known of any battle. */
function toldTallies(aftermath: AftermathRecord): readonly TallyModel[] {
  const learnt = aftermath.fighters.reduce((sum, { experienceGained }) => sum + experienceGained, 0);
  return [
    { label: "Rounds", value: String(aftermath.rounds), note: null },
    { label: "Your fallen", value: String(fallenIn({ aftermath })), note: `of ${aftermath.fighters.length} who fought` },
    { label: "Experience", value: signed(learnt), note: "all together" },
  ];
}

function rowOf(fighter: FighterStatistics, { aftermath, falls, fighters }: BattleStatistics, context: CampaignContext): DeedsRowModel {
  const { fighterId, name, deeds } = fighter;
  const became = aftermath.fighters.find((one) => one.fighterId === fighterId);
  return {
    fighterId,
    name,
    dealt: dealtBy(fighter, fighters),
    details: [...(deeds ? [didIn(deeds).join(BETWEEN)] : []), ...(became ? learntBy(became, context) : [])],
    fell: became && became.takenOutBy !== null ? fateOf(became, falls?.felledBy.get(fighterId) ?? null, context) : null,
  };
}

/** Such as "+3 experience, +1 Move" for one who reached a new level; nothing for one who learnt nothing. */
function learntBy({ experienceGained, advances }: FighterAftermath, context: CampaignContext): readonly string[] {
  const parts = [...(experienceGained > 0 ? [`${signed(experienceGained)} experience`] : []), ...advances.map(({ amount, statId }) => `${signed(amount)} ${statLabel(context, statId)}`)];
  return parts.length > 0 ? [parts.join(", ")] : [];
}

/** Such as "Felled by Horned warden: lost an eye". */
function fateOf({ injuryId }: FighterAftermath, by: string | null, context: CampaignContext): string {
  return `${by === null ? "Fell" : `Felled by ${by}`}${injuryId === null ? "" : `: ${uncapitalised(injuryName(context, injuryId))}`}`;
}

/** The enemies by their kinds: how many of each fell, and to whom. */
function enemyRows(enemies: readonly Enemy[]): readonly SumRowModel[] {
  return [...Map.groupBy(enemies, ({ name }) => name)].map(([name, all]) => {
    const fell = all.filter((enemy) => enemy.fell);
    const fellers = Map.groupBy(fell.flatMap(({ felledBy }) => felledBy ?? []), (feller) => feller);
    return {
      label: several(name, all.length),
      detail: fellers.size > 0 ? `by ${[...fellers].map(([feller, times]) => several(feller, times.length)).join(", ")}` : "",
      amount: fell.length === all.length ? "felled" : fell.length === 0 ? "still standing" : `${fell.length} felled`,
    };
  });
}

/** "Imp ×3", or "Imp" for one alone. */
function several(name: string, count: number): string {
  return count === 1 ? name : `${name} ×${count}`;
}

function brought(aftermath: AftermathRecord, context: CampaignContext): StatisticsPartModel {
  const { loot, underdog } = aftermath;
  const client = clientModel(aftermath, context);
  return {
    label: "What it brought",
    rows: [
      ...loot.map((line) => {
        const { isCoin, by, name, detail, amount } = lootLine(line, aftermath, client, context);
        return isCoin && by === null ? { label: line.reward ? "The mission's prize" : "Taken in battle", detail: "", amount } : { label: name, detail, amount };
      }),
      ...(underdog ? [{ label: "Against the odds", detail: `Weaker by ${underdog.ratingGap} rating`, amount: signedMoney(underdog.funds, context) }] : []),
    ],
  };
}
