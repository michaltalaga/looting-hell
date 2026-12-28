import type { CampaignContext } from "../../src/application/campaignContext.ts";
import { warbandTypeOf } from "../../src/application/campaignContext.ts";
import type { Change } from "../changes/change.ts";
import type { Crew } from "../crew/crew.ts";
import type { CampaignJob } from "../play/job.ts";
import type { WorldWith } from "../play/world.ts";
import { practiceFrom } from "../player/practice.ts";
import type { CampaignStudy } from "./campaigns.ts";
import { studyCampaigns } from "./campaigns.ts";
import type { FighterStudy } from "./fighters.ts";
import { studyFighters } from "./fighters.ts";
import { learn } from "./learning.ts";
import type { MissionStudy } from "./missions.ts";
import { studyMissions } from "./missions.ts";

/** What is to be found out about a warband, and how thoroughly. */
export interface StudyOrder {
  readonly warbandId: string;
  /** The numbers of the content to try otherwise. */
  readonly changes: readonly Change[];
  /** How many missions to fight with bands thrown together, to learn what each fighter is worth. */
  readonly fights: number;
  /** How many campaigns to play in each of these styles, the first of which counts, and of how many missions. */
  readonly styleIds: readonly string[];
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
}

/** How far a study has come: `done` of `all` missions, as a campaign takes as long as all of its own. */
export type OnStudied = (done: number, all: number) => void;

/** How far apart the seeds of a study's parts are, so that none is played with another's dice. */
const SEEDS_APART = 100_000;

/** Finds out how a warband does by the game as it is, or as it would be with some numbers changed: first what its fighters are worth, then what comes of campaigns by somebody who knows that. */
export async function studyBand(crew: Crew, worldWith: WorldWith, order: StudyOrder, onStudied: OnStudied = () => undefined): Promise<BandStudy> {
  const { warbandId, changes, fights, styleIds, campaigns, missions, seed } = order;
  const all = fights + styleIds.length * campaigns * missions;
  const world = worldWith(changes);
  const dice = world.dice(seed);
  const context = world.context(dice);
  const { name, recruits } = warbandTypeOf(context, warbandId);
  const costs = new Map(recruits.map(({ id, cost }) => [id, cost]));
  const priceOf = (typeId: string) => costs.get(typeId) ?? 0;
  const missionIds = missionIdsOf(context, warbandId);

  const tries = await learn(crew, context, { warbandId, changes, fights, seed: seed * SEEDS_APART }, dice, (done) => onStudied(done, all));
  const practice = practiceFrom(tries, recruits.map(({ id }) => id), missionIds, priceOf);
  const jobs = styleIds.flatMap((styleId) => Array.from({ length: campaigns }, (_, at): CampaignJob => ({ kind: "campaign", changes, warbandId, styleId, practice, missions, seed: (seed + 1) * SEEDS_APART + at })));
  const tales = await crew.play(jobs, (done) => onStudied(fights + done * missions, all));
  const byStyle = styleIds.map((_, at) => tales.slice(at * campaigns, (at + 1) * campaigns));
  return {
    warbandId,
    name,
    fighters: studyFighters(tries, recruits, context.theme.wage, missionIds, dice),
    missions: studyMissions(context, warbandId, practice, (byStyle[0] ?? []).flatMap((tale) => tale.missions), priceOf),
    campaigns: styleIds.map((styleId, at) => studyCampaigns(styleId, byStyle[at] ?? [], missions)),
  };
}

const missionIdsOf = (context: CampaignContext, warbandId: string) => context.missions.everyMissionFor(warbandId).map(({ id }) => id);
