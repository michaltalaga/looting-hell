import { warbandTypeOf } from "../../src/application/campaignContext.ts";
import type { Crew } from "../crew/crew.ts";
import type { Ranged } from "../numbers/ranges.ts";
import { mean, shareOf } from "../numbers/ranges.ts";
import type { Gold, MissionJob, MissionTale } from "../play/job.ts";
import type { WorldWith } from "../play/world.ts";
import { goldOnAverage } from "./campaigns.ts";
import { leftOf } from "./missions.ts";

/** One mission to be fought over and over by the same team. */
export interface MissionOrder extends Pick<Required<MissionJob>, "warbandId" | "missionId" | "team" | "experience" | "seed"> {
  readonly times: number;
}

/** How the fighters of one type did on it. */
export interface TypeOnMission {
  readonly typeId: string;
  /** How many of them went each time. */
  readonly count: number;
  /** How often one of them fell, and died of it. */
  readonly falls: number;
  readonly dies: number;
  /** How many enemies one of them felled each time. */
  readonly felled: number;
}

/** What came of a mission fought so many times by the same team. */
export interface OneMissionStudy {
  readonly order: MissionOrder;
  /** How often they did what they went for. */
  readonly done: Ranged;
  readonly rounds: number;
  /** How many fell and died each time. */
  readonly fell: number;
  readonly died: number;
  /** How often nobody fell, one of them, two, and so on up to all of them. */
  readonly byFallen: readonly number[];
  /** What it brought and cost each time, healing those hurt among it. */
  readonly gold: Gold;
  /** What is left of that, once the dead are paid for too. */
  readonly left: number;
  /** In the order in which they were first named. */
  readonly types: readonly TypeOnMission[];
}

/** Has a team fight a mission so many times, each with other dice and as if for the first time, and tells how it goes. */
export async function studyOneMission(crew: Crew, worldWith: WorldWith, order: MissionOrder, onPlayed: (done: number) => void = () => undefined): Promise<OneMissionStudy> {
  const { times, seed, ...mission } = order;
  const tales = await crew.play(Array.from({ length: times }, (_, nth): MissionJob => ({ kind: "mission", changes: [], ...mission, seed: seed + nth })), onPlayed);
  const world = worldWith([]);
  const costs = new Map(warbandTypeOf(world.context(world.dice(seed)), order.warbandId).recruits.map(({ id, cost }) => [id, cost]));
  return toldOf(order, tales, (typeId) => costs.get(typeId) ?? 0);
}

function toldOf(order: MissionOrder, tales: readonly MissionTale[], lossOf: (typeId: string) => number): OneMissionStudy {
  const fallen = tales.map(({ team }) => team.filter(({ fell }) => fell).length);
  return {
    order,
    done: shareOf(tales.filter(({ isDone }) => isDone).length, tales.length),
    rounds: mean(tales.map(({ rounds }) => rounds)),
    fell: mean(fallen),
    died: mean(tales.map(({ team }) => team.filter(({ died }) => died).length)),
    byFallen: Array.from({ length: order.team.length + 1 }, (_, count) => shareIn(fallen, (fell) => fell === count)),
    gold: goldOnAverage(tales.map(({ gold, healing }) => (healing > 0 ? { ...gold, heal: (gold["heal"] ?? 0) - healing } : gold))),
    left: mean(tales.map((tale) => leftOf(tale, lossOf))),
    types: [...new Set(order.team)].map((typeId) => typeOnMission(typeId, tales)),
  };
}

function typeOnMission(typeId: string, tales: readonly MissionTale[]): TypeOnMission {
  const went = tales.flatMap(({ team }) => team.filter((fighter) => fighter.typeId === typeId));
  return {
    typeId,
    count: went.length / Math.max(1, tales.length),
    falls: shareIn(went, ({ fell }) => fell),
    dies: shareIn(went, ({ died }) => died),
    felled: mean(went.map(({ felled }) => felled)),
  };
}

const shareIn = <T>(all: readonly T[], isThat: (one: T) => boolean): number => shareOf(all.filter(isThat).length, all.length).value;
