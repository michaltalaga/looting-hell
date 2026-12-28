import { warbandTypeOf } from "../../src/application/campaignContext.ts";
import type { CampaignContext } from "../../src/application/campaignContext.ts";
import type { RandomSource } from "../../src/domain/ports/randomSource.ts";
import { pickFrom, rollBetween } from "../../src/domain/ports/randomSource.ts";
import type { Change } from "../changes/change.ts";
import type { Crew } from "../crew/crew.ts";
import type { MissionJob, MissionTale } from "../play/job.ts";
import type { Practice } from "../player/practice.ts";
import { strengthsIn, teamStrength } from "../player/practice.ts";

/** What is to be learned: how a warband does on its missions, from so many of them. */
export interface Lesson {
  readonly warbandId: string;
  readonly changes: readonly Change[];
  readonly fights: number;
  readonly seed: number;
}

/** How many times the bands are thrown together anew by what was learned so far. */
const ROUNDS = 5;
/** How many go in the first round at most beside the band's places, as buildings give it more. */
const MORE_THAN_PLACES = 4;
/** How often one of those who lead goes along: as often as not. */
const LEADER_GOES = 0.5;
/** How far from an even fight a band is made, up or down, as the logarithm of how many times what it takes: a fight whose end is known beforehand teaches nothing. */
const FROM_EVEN = 0.5;
/** Nobody is sent in larger bands than this, whatever it would take. */
const LARGEST = 40;

type Known = Pick<Practice, "strength" | "guards">;

/**
 * Fights missions with bands thrown together at random, so that what each fighter does for a team can be told apart from what the
 * others do. The first bands are of any size; after that they are made so strong that the fight may well go either way.
 */
export async function learn(crew: Crew, context: CampaignContext, lesson: Lesson, random: RandomSource, onPlayed: (done: number) => void = () => undefined): Promise<readonly MissionTale[]> {
  const typeIds = warbandTypeOf(context, lesson.warbandId).recruits.map(({ id }) => id);
  const missionIds = context.missions.everyMissionFor(lesson.warbandId).map(({ id }) => id);
  if (missionIds.length === 0) throw new Error(`No mission is offered to the warband "${lesson.warbandId}"`);
  const tales: MissionTale[] = [];
  for (let round = 1; round <= ROUNDS; round += 1) {
    const known = tales.length > 0 ? strengthsIn(tales, typeIds, missionIds) : null;
    const jobs = Array.from({ length: Math.round((lesson.fights * round) / ROUNDS) - tales.length }, (_, at): MissionJob => {
      const nth = tales.length + at;
      // Every mission as often as any other, so that none is known less well.
      const missionId = missionIds[nth % missionIds.length] as string;
      const { warbandId, changes, seed } = lesson;
      return { kind: "mission", changes, warbandId, missionId, team: teamFor(context, warbandId, missionId, known, random), seed: seed + nth };
    });
    const before = tales.length;
    tales.push(...(await crew.play(jobs, (done) => onPlayed(before + done))));
  }
  return tales;
}

function teamFor(context: CampaignContext, warbandId: string, missionId: string, known: Known | null, random: RandomSource): readonly string[] {
  const { recruits, baseCapacity } = warbandTypeOf(context, warbandId);
  const ofThose = (hireable: boolean) => recruits.filter((recruit) => recruit.hireable === hireable).map(({ id }) => id);
  const [hired, leaders] = [ofThose(true), ofThose(false)];
  const leader = leaders.length > 0 && random.next() < LEADER_GOES ? [pickFrom(random, leaders)] : [];
  if (!known) return [...leader, ...Array.from({ length: rollBetween(random, 1, baseCapacity + MORE_THAN_PLACES) }, () => pickFrom(random, hired))];
  const enough = (known.guards[missionId] ?? 1) * Math.exp((2 * random.next() - 1) * FROM_EVEN);
  const team = [...leader];
  do team.push(pickFrom(random, hired)); while (team.length < LARGEST && teamStrength(team.map((typeId) => ({ typeId })), known.strength) < enough);
  return team;
}
