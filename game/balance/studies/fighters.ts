import type { RandomSource } from "../../src/domain/ports/randomSource.ts";
import type { RecruitType, Wage } from "../../src/domain/model/warband.ts";
import type { Ranged } from "../numbers/ranges.ts";
import { mean, strays, sum } from "../numbers/ranges.ts";
import type { MissionTale } from "../play/job.ts";
import { strengthsIn } from "../player/practice.ts";

/** How often the fights are drawn anew by lot, to see how sure a strength is. */
const DRAWS = 60;

/** Whether somebody costs less than what they do for a team is worth, about that, or more. */
export type Worth = "cheap" | "fair" | "dear";

/** What a type of fighter does for a band, and what it costs. */
export interface FighterStudy {
  readonly typeId: string;
  readonly name: string;
  readonly hireable: boolean;
  /** How much one does for a team, the usual one of the band 1. */
  readonly strength: Ranged;
  readonly cost: number;
  readonly wage: Wage;
  /** What one would cost at the price for strength that the band as a whole is hired at. */
  readonly fairCost: Ranged;
  /** The same of what they are paid for a mission. */
  readonly fairWage: Ranged;
  readonly worth: Worth;
  readonly wageWorth: Worth;
  /** On how many of the missions they went on they fell. */
  readonly falls: number;
  /** How many enemies they felled on each. */
  readonly felled: number;
}

/** Which fighters are worth their price, by the missions of bands thrown together at random. */
export function studyFighters(tales: readonly MissionTale[], recruits: readonly RecruitType[], usualWage: Wage, missionIds: readonly string[], random: RandomSource): readonly FighterStudy[] {
  const typeIds = recruits.map(({ id }) => id);
  const strengths = (of: readonly MissionTale[]) => {
    const { strength } = strengthsIn(of, typeIds, missionIds);
    // Told against the usual one of those hired, so that a band's numbers can be read by themselves.
    const usual = mean(recruits.filter(({ hireable }) => hireable).map(({ id }) => strength[id] ?? 1));
    return typeIds.map((id) => (strength[id] ?? 1) / usual);
  };
  const [values, ranges] = [strengths(tales), strays(tales, DRAWS, random, strengths)];
  const all = recruits.map((recruit, at) => ({ recruit, strength: { value: values[at] ?? 1, low: ranges[at]?.low ?? 0, high: ranges[at]?.high ?? 0 }, wage: recruit.wage ?? usualWage }));
  const hired = all.filter(({ recruit }) => recruit.hireable);
  const perStrength = (priceOf: (one: (typeof all)[number]) => number) => sum(hired.map(priceOf)) / Math.max(Number.EPSILON, sum(hired.map(({ strength }) => strength.value)));
  const [costRate, wageRate] = [perStrength(({ recruit }) => recruit.cost), perStrength(({ wage }) => wage.mission)];
  return all.map(({ recruit, strength, wage }) => {
    const went = tales.flatMap(({ team }) => team.filter(({ typeId }) => typeId === recruit.id));
    const [fairCost, fairWage] = [times(strength, costRate), times(strength, wageRate)];
    return {
      typeId: recruit.id,
      name: recruit.name,
      hireable: recruit.hireable,
      strength,
      cost: recruit.cost,
      wage,
      fairCost,
      fairWage,
      worth: worthFor(recruit.cost, fairCost),
      wageWorth: worthFor(wage.mission, fairWage),
      falls: mean(went.map(({ fell }) => (fell ? 1 : 0))),
      felled: mean(went.map(({ felled }) => felled)),
    };
  });
}

const times = ({ value, low, high }: Ranged, by: number): Ranged => ({ value: value * by, low: low * by, high: high * by });

function worthFor(price: number, fair: Ranged): Worth {
  if (price < fair.low) return "cheap";
  return price > fair.high ? "dear" : "fair";
}
