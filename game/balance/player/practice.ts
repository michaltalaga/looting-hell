import type { MissionTale } from "../play/job.ts";
import { chanceOf, likeliest } from "../numbers/logistic.ts";
import { mean, sum } from "../numbers/ranges.ts";

/**
 * What a player knows of the game from having played: how strong each type of fighter turns out to be, how strong a team each
 * mission takes, what it brings, and what a fall costs. It is learned from missions fought by the rules as they are, never written
 * down here, so a player knows their way about in changed rules too.
 */
export interface Practice {
  /** How much each type of fighter does for a team, the usual one 1. */
  readonly strength: Readonly<Record<string, number>>;
  /** How strong a team wins each mission every other time. */
  readonly guards: Readonly<Record<string, number>>;
  /** How much a stronger team helps. */
  readonly steepness: number;
  /** How a fighter's chance to fall goes with how strong the team is: where it is even, and how fast it changes. */
  readonly falls: { readonly even: number; readonly steepness: number };
  /** The gold each mission brings on average, wages aside, won and lost. */
  readonly takes: Readonly<Record<string, { readonly won: number; readonly lost: number }>>;
  /** What a fall costs on average, dead and hurt taken together, as a share of the price of whoever fell. */
  readonly fallCost: number;
}

/** What of a team's strength is looked at: how many of each type went, and where. */
type Fought = Pick<MissionTale, "missionId" | "isWon" | "team">;

/** How hard numbers are held to where they start: as sure as a few fights would make one of them. */
const TYPES_ALIKE = 3;
const GUARDS_UNKNOWN = 0.05;
const STEEPNESS_USUAL = 5;
/** How much a stronger team helps before anything is known: what 1500 fights of the turn-based battle came to. Any other engine's fights soon tell otherwise. */
const FIRST_GUESS_STEEPNESS = 7;

export function teamStrength(team: readonly { readonly typeId: string }[], strength: Practice["strength"]): number {
  return sum(team.map(({ typeId }) => strength[typeId] ?? 1));
}

/** How strong each type and each mission's guards turn out from these fights: a team's strength is that of its fighters together, and what counts is how many times that of the guards it is. */
export function strengthsIn(fights: readonly Fought[], typeIds: readonly string[], missionIds: readonly string[]): Pick<Practice, "strength" | "guards" | "steepness"> {
  const usualTeam = Math.log(Math.max(1, mean(fights.map(({ team }) => team.length))));
  const types = typeIds.length;
  const steep = types + missionIds.length;
  // Each number is looked for as its logarithm, as only how many times more matters.
  const start = [...typeIds.map(() => 0), ...missionIds.map(() => usualTeam), Math.log(FIRST_GUESS_STEEPNESS)];
  const firmness = [...typeIds.map(() => TYPES_ALIKE), ...missionIds.map(() => GUARDS_UNKNOWN), STEEPNESS_USUAL];
  const counted = fights.map(({ team, missionId, isWon }) => {
    const [went, guards] = [headcount(team, typeIds), types + missionIds.indexOf(missionId)];
    return { isWon, went, guards, of: [...went.map(({ type }) => type), guards, steep] };
  });
  const found = likeliest(start, firmness, (numbers) => {
    const steepness = Math.exp(numbers[steep] ?? 0);
    const each = typeIds.map((_, at) => Math.exp(numbers[at] ?? 0));
    return counted.map(({ isWon, went, guards, of }) => {
      const strength = went.reduce((all, { type, count }) => all + count * (each[type] ?? 0), 0);
      const lean = steepness * (Math.log(strength) - (numbers[guards] ?? 0));
      const slopes = went.map(({ type, count }) => (steepness * count * (each[type] ?? 0)) / strength);
      slopes.push(-steepness, lean);
      return { cameOff: isWon, lean, of, slopes };
    });
  });
  const named = (ids: readonly string[], from: number) => Object.fromEntries(ids.map((id, at) => [id, Math.exp(found[from + at] ?? 0)]));
  return { strength: named(typeIds, 0), guards: named(missionIds, types), steepness: Math.exp(found[steep] ?? 0) };
}

/** How many of each type went, by where the type is in the list; whoever is none of these isn't counted. */
function headcount(team: Fought["team"], typeIds: readonly string[]): readonly { readonly type: number; readonly count: number }[] {
  const counts = typeIds.map(() => 0);
  for (const { typeId } of team) {
    const type = typeIds.indexOf(typeId);
    if (type >= 0) counts[type] = (counts[type] ?? 0) + 1;
  }
  return counts.flatMap((count, type) => (count > 0 ? [{ type, count }] : []));
}

/** All that these missions teach. `priceOf` tells what a fighter of a type costs. */
export function practiceFrom(tales: readonly MissionTale[], typeIds: readonly string[], missionIds: readonly string[], priceOf: (typeId: string) => number): Practice {
  const strengths = strengthsIn(tales, typeIds, missionIds);
  const each = tales.flatMap(({ team, missionId }) => {
    const ahead = Math.log(teamStrength(team, strengths.strength) / (strengths.guards[missionId] ?? 1));
    return team.map(({ fell }) => ({ cameOff: fell, of: [0, 1], slopes: [1, -ahead], ahead }));
  });
  const [even = 0, steepness = 0] = likeliest([0, 0], [1, 1], ([at = 0, by = 0]) => each.map(({ cameOff, of, slopes, ahead }) => ({ cameOff, lean: at - by * ahead, of, slopes })));
  const fallen = tales.flatMap(({ team }) => team.filter(({ fell }) => fell));
  const lost = sum(fallen.filter(({ died }) => died).map(({ typeId }) => priceOf(typeId))) + sum(tales.map(({ healing }) => healing));
  return {
    ...strengths,
    falls: { even, steepness },
    takes: takesIn(tales, missionIds),
    fallCost: lost / Math.max(1, sum(fallen.map(({ typeId }) => priceOf(typeId)))),
  };
}

/** What each mission brings by these, wages aside. */
export function takesIn(tales: readonly MissionTale[], missionIds: readonly string[]): Practice["takes"] {
  const brought = new Map(missionIds.map((id) => [id, { won: [] as number[], lost: [] as number[] }]));
  for (const { missionId, isWon, gold } of tales) brought.get(missionId)?.[isWon ? "won" : "lost"].push(sum(Object.values(gold).filter((amount) => amount > 0)));
  return Object.fromEntries([...brought].map(([id, { won, lost }]) => [id, { won: mean(won), lost: mean(lost) }]));
}

/** What a player expects of a mission for a team so strong. */
export function expects({ guards, steepness, falls, takes }: Practice, missionId: string, strength: number): { readonly winning: number; readonly falling: number; readonly take: number } {
  const ahead = Math.log(Math.max(Number.EPSILON, strength) / (guards[missionId] ?? 1));
  const winning = chanceOf(steepness * ahead);
  const take = takes[missionId];
  return { winning, falling: chanceOf(falls.even - falls.steepness * ahead), take: take ? winning * take.won + (1 - winning) * take.lost : 0 };
}
