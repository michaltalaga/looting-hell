import type { RecruitType, WarbandType } from "../../../src/domain/model/warband.ts";

/** What is to be tried: which warband goes where, with whom, and how often. */
export interface TryOut {
  readonly warbandId: string;
  readonly missionId: string;
  /** How many go of each type of fighter, by its id; nobody of one that isn't named. */
  readonly team: Readonly<Record<string, number>>;
  /** The level all of them are at, the first being 1. */
  readonly level: number;
  readonly times: number;
}

/** How many of a type may go: of those whom nobody can hire there is only one. */
export const mostOf = ({ hireable }: Pick<RecruitType, "hireable">): number => (hireable ? Infinity : 1);

/** The band that a warband of this type starts a game with. */
export function startingTeam({ startingRoster }: Pick<WarbandType, "startingRoster">): TryOut["team"] {
  return startingRoster.reduce<Record<string, number>>((team, { recruitId }) => ({ ...team, [recruitId]: (team[recruitId] ?? 0) + 1 }), {});
}

/** The team with so many more, or fewer, of a type, as far as that goes. */
export function teamWith(team: TryOut["team"], recruit: Pick<RecruitType, "id" | "hireable">, more: number): TryOut["team"] {
  return { ...team, [recruit.id]: Math.min(mostOf(recruit), Math.max(0, (team[recruit.id] ?? 0) + more)) };
}

/** Everybody who goes, by the type each is of, in the order of the warband's list; whoever isn't on it any more stays at home. */
export function everybodyIn(team: TryOut["team"], { recruits }: Pick<WarbandType, "recruits">): readonly string[] {
  return recruits.flatMap((recruit) => Array.from({ length: Math.min(mostOf(recruit), team[recruit.id] ?? 0) }, () => recruit.id));
}
