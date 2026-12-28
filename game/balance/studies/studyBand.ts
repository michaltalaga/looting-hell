import type { CampaignContext } from "../../src/application/campaignContext.ts";
import { warbandTypeOf } from "../../src/application/campaignContext.ts";
import type { Change } from "../changes/change.ts";
import type { Crew } from "../crew/crew.ts";
import type { WorldWith } from "../play/world.ts";
import type { Subjects } from "../player/players.ts";
import { playersTaughtBy } from "../player/players.ts";
import { practiceFrom } from "../player/practice.ts";
import { campaignsInAll, playCampaigns } from "./campaigning.ts";
import type { CampaignStudy } from "./campaigns.ts";
import { studyCampaigns } from "./campaigns.ts";
import type { FighterStudy } from "./fighters.ts";
import { studyFighters } from "./fighters.ts";
import { learn } from "./learning.ts";
import type { MissionStudy } from "./missions.ts";
import { studyMissions } from "./missions.ts";
import type { WithoutStudy } from "./without.ts";
import { studyWithout } from "./without.ts";

/** What is to be found out about a warband, and how thoroughly. */
export interface StudyOrder {
  readonly warbandId: string;
  /** The numbers of the content to try otherwise. */
  readonly changes: readonly Change[];
  /** How many missions to fight with bands thrown together, to learn what each fighter is worth. */
  readonly fights: number;
  /** How many campaigns to play in each of these styles, the first of which counts, and of how many missions. */
  readonly styleIds: readonly string[];
  /** The types of fighters to play without as well, each in as many campaigns of its own. */
  readonly without: readonly string[];
  readonly campaigns: number;
  readonly missions: number;
  readonly seed: number;
}

export interface BandStudy {
  readonly warbandId: string;
  readonly name: string;
  readonly fighters: readonly FighterStudy[];
  readonly missions: readonly MissionStudy[];
  /** One for each style. */
  readonly campaigns: readonly CampaignStudy[];
  /** One for each type of fighter played without. */
  readonly without: readonly WithoutStudy[];
}

/** How far a study has come: `done` of `all` missions, as a campaign takes as long as all of its own. */
export type OnStudied = (done: number, all: number) => void;

/** How far apart the seeds of a study's parts are, so that none is played with another's dice. */
const SEEDS_APART = 100_000;

/** Finds out how a warband does by the game as it is, or as it would be with some numbers changed: first what its fighters are worth, then what comes of campaigns by players who know that. */
export async function studyBand(crew: Crew, worldWith: WorldWith, order: StudyOrder, onStudied: OnStudied = () => undefined): Promise<BandStudy> {
  const { warbandId, changes, fights, styleIds, campaigns, missions, seed } = order;
  const world = worldWith(changes);
  const dice = world.dice(seed);
  const context = world.context(dice);
  const { name, recruits } = warbandTypeOf(context, warbandId);
  const costs = new Map(recruits.map(({ id, cost }) => [id, cost]));
  const priceOf = (typeId: string) => costs.get(typeId) ?? 0;
  const missionIds = missionIdsOf(context, warbandId);
  const subjects: Subjects = { typeIds: recruits.map(({ id }) => id), missionIds, priceOf };
  const [usual] = styleIds;
  const shunned = usual === undefined ? [] : recruits.filter(({ id }) => order.without.includes(id));
  const ways = [...styleIds.map((styleId) => ({ styleId, without: null })), ...shunned.map(({ id }) => ({ styleId: usual as string, without: id }))];
  const all = fights + ways.length * campaignsInAll(campaigns) * missions;

  const tries = await learn(crew, context, { warbandId, changes, fights, seed: seed * SEEDS_APART }, dice, (done) => onStudied(done, all));
  const tales = await playCampaigns(crew, playersTaughtBy(tries, campaigns, subjects, dice), subjects, { warbandId, changes, ways, missions, seed: (seed + 1) * SEEDS_APART }, dice, (done) => onStudied(fights + done * missions, all));
  const talesOf = (way: number) => tales[way] ?? [];
  return {
    warbandId,
    name,
    fighters: studyFighters(tries, recruits, context.theme.wage, missionIds, dice),
    missions: studyMissions(context, warbandId, practiceFrom(tries, subjects.typeIds, missionIds, priceOf), usual === undefined ? [] : talesOf(0).flatMap((tale) => tale.missions), priceOf),
    campaigns: styleIds.map((styleId, at) => studyCampaigns(styleId, talesOf(at), missions)),
    without: shunned.map((recruit, at) => studyWithout({ typeId: recruit.id, name: recruit.name }, talesOf(0), talesOf(styleIds.length + at), dice)),
  };
}

const missionIdsOf = (context: CampaignContext, warbandId: string) => context.missions.everyMissionFor(warbandId).map(({ id }) => id);
