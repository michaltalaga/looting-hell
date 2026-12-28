import type { RandomSource } from "../../src/domain/ports/randomSource.ts";
import type { Change } from "../changes/change.ts";
import type { Crew } from "../crew/crew.ts";
import type { CampaignJob, CampaignTale } from "../play/job.ts";
import type { Player, Subjects } from "../player/players.ts";
import { whoHaveAlsoSeen } from "../player/players.ts";

/** How a band is played: in what style, and without which type of fighter, if any. */
export type Way = Pick<CampaignJob, "styleId" | "without">;

/** The campaigns to play, one of each player in each way. */
export interface Campaigning {
  readonly warbandId: string;
  readonly changes: readonly Change[];
  readonly ways: readonly Way[];
  readonly missions: number;
  readonly seed: number;
}

/** Campaigns of each way, in the order of the ways. */
type OfEachWay<T> = readonly (readonly T[])[];

/**
 * How many times some of the players play campaigns to learn before those that count, and what share of them each time. Fights with
 * bands thrown together tell too little of what each mission brings, and whoever goes by them alone always picks the mission they
 * think too much of. In their first campaigns they find that out.
 */
const TRIAL_ROUNDS = 2;
const SHARE_TRYING = 1 / 4;
/** How far apart the seeds of the rounds are, so that none is played with another's dice. */
const ROUNDS_APART = 10_000;

/** Who plays in a round of trials: others each time, while there are any. */
function tryingIn<T>(round: number, players: readonly T[]): readonly T[] {
  const each = Math.ceil(players.length * SHARE_TRYING);
  return players.slice((round - 1) * each, round * each);
}

const TRIALS = Array.from({ length: TRIAL_ROUNDS }, (_, at) => at + 1);

/** How many campaigns so many players play in each way, their trials among them. */
export function campaignsInAll(players: number): number {
  const those = Array.from({ length: players }, (_, at) => at);
  return players + TRIALS.reduce((all, round) => all + tryingIn(round, those).length, 0);
}

/** Plays campaigns in each way, every one by a player of its own, and gives those that count: for each way, one of each player, in their order. */
export async function playCampaigns(crew: Crew, players: readonly Player[], subjects: Subjects, order: Campaigning, random: RandomSource, onPlayed: (campaigns: number) => void = () => undefined): Promise<OfEachWay<CampaignTale>> {
  const { warbandId, changes, ways, missions, seed } = order;
  let played = 0;
  // Every way is played with the same dice, so that what differs comes of the way and not of luck.
  const play = async (who: OfEachWay<Player>, round: number): Promise<OfEachWay<CampaignTale>> => {
    const jobs = ways.flatMap((way, nth) => (who[nth] ?? []).map(({ practice }, at): CampaignJob => ({ kind: "campaign", warbandId, changes, missions, ...way, practice, seed: seed + round * ROUNDS_APART + at })));
    const tales = await crew.play(jobs, (done) => onPlayed(played + done));
    played += tales.length;
    const each = jobs.length / Math.max(1, ways.length);
    return ways.map((_, nth) => tales.slice(nth * each, (nth + 1) * each));
  };

  // Who plays in one way learns from others who do alone, so that what comes of it doesn't hang on which ways are looked at beside it.
  let tried: OfEachWay<CampaignTale> = ways.map(() => []);
  const wiser = () => tried.map((tales) => whoHaveAlsoSeen(players, tales.flatMap((tale) => tale.missions), subjects, random));
  for (const round of TRIALS) {
    const more = await play(wiser().map((those) => tryingIn(round, those)), round);
    tried = tried.map((tales, nth) => [...tales, ...(more[nth] ?? [])]);
  }
  return play(wiser(), 0);
}
