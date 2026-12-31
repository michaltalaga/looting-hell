import type { Fighter } from "../model/fighter";
import type { HomeState } from "../model/home";
import type { StatDefinition, Stats } from "../model/stats";
import type { TraitKind } from "../battle/ports/traitKind";
import type { AdvancementRule } from "./advancement";
import type { DrolleryRule } from "./drolleries";
import type { WayToDie } from "./deaths";
import type { PayScale } from "./payScale";
import type { FighterPricing } from "./pricing";
import type { EquipmentDefinition } from "../model/equipment";
import type { Wage, Warband, WarbandType } from "../model/warband";
import type { MusterDraft } from "./effects";
import type { HomeRules } from "./homeRules";
import type { PostBattleStep } from "./postBattle";
import type { SuccessionRule } from "./succession";

export type InjuryOutcome =
  | { readonly kind: "dead" }
  | { readonly kind: "recovered" }
  | { readonly kind: "missBattles"; readonly battles: number; readonly healCost: number }
  | { readonly kind: "lasting"; readonly statId: string; readonly amount: number };

export interface InjuryDefinition {
  readonly id: string;
  readonly name: string;
  readonly outcome: InjuryOutcome;
}

export interface UpkeepContext {
  readonly home: HomeState;
  readonly homeRules: HomeRules;
  /** Missions gone on since upkeep was last charged. */
  readonly missions: number;
  /** Everyone in the warband now. */
  readonly fighters: readonly Fighter[];
  /** Who went on the last mission, by id. */
  readonly sent: readonly string[];
  readonly wageOf: (fighter: Fighter) => Wage;
}

/** What upkeep costs, part by part. */
export interface UpkeepBill {
  readonly buildings: number;
  readonly wages: number;
}

export function billTotal(bill: UpkeepBill): number {
  return bill.buildings + bill.wages;
}

/** One fighter's pay due. */
export interface WageDue {
  readonly fighterId: string;
  readonly amount: number;
}

/** When upkeep falls due and how much: the buildings' keep and the fighters' pay. */
export interface UpkeepPolicy {
  bill(context: UpkeepContext): UpkeepBill;
  /** The bill's wages, fighter by fighter. */
  wagesDue(context: UpkeepContext): readonly WageDue[];
}

export interface ArrearsContext {
  readonly funds: number;
  readonly home: HomeState;
  readonly homeRules: HomeRules;
  readonly dueFor: (home: HomeState) => number;
}

export interface ArrearsSettlement {
  readonly home: HomeState;
  readonly paid: number;
  readonly lowered: readonly string[];
}

/** What happens to the home when upkeep falls due, paid or not. */
export interface ArrearsRule {
  settle(context: ArrearsContext): ArrearsSettlement;
}

/** What was paid of the wages due, and what each fighter is still owed. */
export interface WagePayment {
  readonly paid: number;
  readonly owed: ReadonlyMap<string, number>;
}

/** How the coffer pays the wages due when it may not hold enough for all of them. */
export interface WageRule {
  pay(funds: number, due: readonly WageDue[]): WagePayment;
}

/** How wounds mend, before home effects. */
export interface HealingRule {
  /** How much of a wound mends with each mission sat out. */
  readonly mendedPerMission: number;
  /** The price of healing a recovering fighter at once; null if they can't be healed. */
  baseCost(fighter: Fighter): number | null;
}

/** How strong a warband is, for the underdog bonus. */
export interface WarbandRating {
  rate(fighters: readonly Fighter[]): number;
}

/** Who may fight and what the base roster looks like before home effects. As many as are fit may go: what keeps a band small is each one's wage. */
export interface MusterRules {
  isEligible(fighter: Fighter): boolean;
  draft(warband: Warband, selection: readonly string[], type: WarbandType, equipment: readonly EquipmentDefinition[]): MusterDraft;
}

/** A complete ruleset: one provider for each rule the strategic layer uses. */
export interface Ruleset {
  readonly id: string;
  readonly stats: readonly StatDefinition[];
  /** The numbers every weapon has, such as its range. */
  readonly weaponStats: readonly StatDefinition[];
  /** The numbers all armour has, such as what it takes off the damage of a blow. */
  readonly armourStats: readonly StatDefinition[];
  /** The numbers of somebody neither weak nor strong, whom everybody else is measured by: whoever is of no kind known has them. */
  readonly ordinary: Stats;
  /** What a fighter type is worth, suggested to whoever sets its price. */
  readonly pricing: FighterPricing;
  /** What weapons and people may do of their own in a battle; which of them does what is content. */
  readonly traits: readonly TraitKind[];
  readonly injuries: readonly InjuryDefinition[];
  /** The ways to die in battle that are told of the dead, the most telling first. */
  readonly deaths: readonly WayToDie[];
  readonly advancement: AdvancementRule;
  readonly postBattle: readonly PostBattleStep[];
  /** Which drolleries chance has there from one battle to the next. */
  readonly drolleries: DrolleryRule;
  readonly succession: SuccessionRule;
  /** What each fighter is paid. */
  readonly pay: PayScale;
  readonly upkeep: UpkeepPolicy;
  readonly arrears: ArrearsRule;
  readonly wages: WageRule;
  readonly healing: HealingRule;
  readonly rating: WarbandRating;
  readonly muster: MusterRules;
}
