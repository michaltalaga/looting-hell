import type { Ranged } from "../numbers/ranges.ts";
import { mean, quantile, shareOf, sum } from "../numbers/ranges.ts";
import type { CampaignTale, Gold, HomeTale } from "../play/job.ts";
import type { Judgement } from "../targets.ts";
import { judged, TARGETS } from "../targets.ts";

/** How much lies between a poor campaign and a rich one: one in ten is poorer than the first of these, one in ten richer than the last. */
export interface Spread {
  readonly poor: number;
  readonly middle: number;
  readonly rich: number;
}

/** How the bands that got as far stood as they came home from so many missions. */
export interface Homecoming {
  readonly mission: number;
  /** The share of campaigns that got as far. */
  readonly going: number;
  readonly funds: Spread;
  readonly fighters: number;
  readonly hurt: number;
}

export interface CampaignStudy {
  readonly styleId: string;
  readonly campaigns: number;
  readonly missions: number;
  /** The share of campaigns in which the band went broke: it owed its people their wages time after time, or could send nobody any more. */
  readonly broke: Ranged;
  readonly brokeIs: Judgement;
  /** After how many missions the first and the usual one of those who went broke did; null when nobody did. */
  readonly brokeAfter: { readonly first: number; readonly middle: number } | null;
  /** On how many of all missions the band set out with something still too dear for it. */
  readonly wanting: Ranged;
  readonly wantingIs: Judgement;
  readonly won: number;
  /** How many the player thought they would win: far from what they won, they misjudge the game, and the rest is worth little. */
  readonly expected: number;
  readonly teamSize: number;
  /** How many fell and how many died on a mission, on average. */
  readonly fell: number;
  readonly died: number;
  /** What each mission brought and cost on average, what was done at home before it too, by what for. */
  readonly gold: Gold;
  readonly homecomings: readonly Homecoming[];
}

/** A band that comes home so many times in a row without the gold to pay its people is broke: it can go on, but neither hires nor builds. */
const TIMES_OWING = 3;

const POOR = 0.1;
const RICH = 0.9;

/** What came of campaigns played in one style. */
export function studyCampaigns(styleId: string, tales: readonly CampaignTale[], missions: number): CampaignStudy {
  const brokeAfter = tales.map(missionsUntilBroke).filter((after) => after !== null);
  const broke = shareOf(brokeAfter.length, tales.length);
  const gone = tales.flatMap((tale) => tale.missions);
  const wanting = shareOf(gone.filter(({ home }) => isWanting(home)).length, gone.length);
  return {
    styleId,
    campaigns: tales.length,
    missions,
    broke,
    brokeIs: judged(broke, TARGETS.broke),
    brokeAfter: brokeAfter.length > 0 ? { first: Math.min(...brokeAfter), middle: Math.round(quantile(brokeAfter, 0.5)) } : null,
    wanting,
    wantingIs: judged(wanting, TARGETS.wanting),
    won: mean(gone.map(({ isWon }) => (isWon ? 1 : 0))),
    expected: mean(gone.map(({ expected }) => expected)),
    teamSize: mean(gone.map(({ team }) => team.length)),
    fell: mean(gone.map(({ team }) => team.filter(({ fell }) => fell).length)),
    died: mean(gone.map(({ team }) => team.filter(({ died }) => died).length)),
    gold: goldOnAverage(gone.map(({ gold, home }) => together(gold, home.gold))),
    homecomings: homecomingsOf(tales, missions),
  };
}

export const wentBroke = (tale: CampaignTale): boolean => missionsUntilBroke(tale) !== null;

/** After how many missions a band was broke: it kept owing its people their wages, or there was nobody to send any more. Null when it never was. */
function missionsUntilBroke({ missions, isStuck }: CampaignTale): number | null {
  const owing = missions.findIndex((_, at) => at + 1 >= TIMES_OWING && missions.slice(at + 1 - TIMES_OWING, at + 1).every(({ home }) => home.owed > 0));
  if (owing >= 0) return owing;
  return isStuck ? missions.length : null;
}

/** Whether something was left to buy that the band couldn't afford, once the player had bought all they wanted. */
function isWanting({ stillToBuy }: HomeTale): boolean {
  return stillToBuy !== null && stillToBuy.price > stillToBuy.funds;
}

function together(one: Gold, other: Gold): Gold {
  return Object.fromEntries([...new Set([...Object.keys(one), ...Object.keys(other)])].map((kind) => [kind, (one[kind] ?? 0) + (other[kind] ?? 0)]));
}

export function goldOnAverage(each: readonly Gold[]): Gold {
  const kinds = [...new Set(each.flatMap((gold) => Object.keys(gold)))].toSorted();
  return Object.fromEntries(kinds.map((kind) => [kind, sum(each.map((gold) => gold[kind] ?? 0)) / Math.max(1, each.length)]));
}

function homecomingsOf(tales: readonly CampaignTale[], missions: number): readonly Homecoming[] {
  return Array.from({ length: missions }, (_, mission) => mission).flatMap((mission) => {
    const homes = tales.flatMap((tale) => tale.missions[mission]?.home ?? []);
    if (homes.length === 0) return [];
    const funds = homes.map((home) => home.funds);
    return [{ mission, going: homes.length / tales.length, funds: { poor: quantile(funds, POOR), middle: quantile(funds, 0.5), rich: quantile(funds, RICH) }, fighters: mean(homes.map(({ fighters }) => fighters)), hurt: mean(homes.map(({ hurt }) => hurt)) }];
  });
}
