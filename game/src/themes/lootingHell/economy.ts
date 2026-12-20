import type { StartingImprovement } from "../../domain/model/home";
import type { Wage, WarbandType } from "../../domain/model/warband";
import economy from "./content/economy.json";

/** What one warband type starts with and pays, kept beside its warband file until the content editor edits it. */
export interface WarbandEconomy {
  readonly startingFunds?: number;
  readonly startingBuildings?: readonly StartingImprovement[];
  /** Each fighter type's wage, by its id. */
  readonly wages?: Readonly<Record<string, Wage>>;
}

/** What a warband starts with in its coffer unless its own economy says otherwise. */
export const STARTING_FUNDS: number = economy.startingFunds;
/** What a fighter is paid when their type names no wage. */
export const USUAL_WAGE: Wage = economy.wage;
/** How much more a fighter is paid for each level gained. */
export const WAGE_RISE: Wage = economy.wageRise;

const WARBANDS: Readonly<Record<string, WarbandEconomy>> = economy.warbands;

/** A warband type with its starting funds, starting buildings and wages from the economy file. */
export function withEconomy(type: WarbandType, economies: Readonly<Record<string, WarbandEconomy>> = WARBANDS): WarbandType {
  const own = economies[type.id];
  if (!own) return type;
  const wages = own.wages ?? {};
  const unknown = Object.keys(wages).filter((recruitId) => !type.recruits.some((recruit) => recruit.id === recruitId));
  if (unknown.length > 0) throw new Error(`The economy of ${type.id} pays unknown fighter types: ${unknown.join(", ")}`);
  return {
    ...type,
    ...(own.startingFunds === undefined ? {} : { startingFunds: own.startingFunds }),
    ...(own.startingBuildings === undefined ? {} : { startingBuildings: own.startingBuildings }),
    recruits: type.recruits.map((recruit) => {
      const wage = wages[recruit.id];
      return wage ? { ...recruit, wage } : recruit;
    }),
  };
}
