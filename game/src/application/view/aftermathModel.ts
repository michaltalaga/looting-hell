import type { FigureModel } from "./figureModel";
import type { MissionNameModel } from "./missionCardModel";
import type { ActionModel, RosterRowModel } from "./viewModel";

/** A fighter who went on the mission, as the aftermath shows them. */
export interface VeteranModel {
  readonly fighterId: string;
  /** Their fighter type, by id: what they are drawn as. */
  readonly recruitId: string;
  /** The injuries they came to the battle with for good, by id, which show on their figure. */
  readonly lastingInjuries: readonly string[];
  readonly name: string;
  /** The fighter as a small painted figure, where no picture of them can be taken. */
  readonly figure: FigureModel;
  /** What they learnt by it, or null where that is nothing, as for the dead. */
  readonly growth: GrowthModel | null;
}

/** What a fighter learnt in a battle, and every level it raised them. */
export interface GrowthModel {
  /** Such as "+3" and "experience". */
  readonly learnt: string;
  readonly of: string;
  /** How the way to the next level fills: for each level reached in turn, and last for the one still to come. */
  readonly fills: readonly FillModel[];
  /** Each level reached, such as "Level 2", and what came of it, such as "+1 Toughness". */
  readonly levels: readonly { readonly label: string; readonly gain: string }[];
}

/** From how full to how full, from 0 to 1. */
export interface FillModel {
  readonly from: number;
  readonly to: number;
}

/** One kind of loot brought home. */
export interface LootLineModel {
  readonly lootId: string;
  /** Whether it is coin, not things that can be told apart. */
  readonly isCoin: boolean;
  /** How many pieces of it, or how much coin. */
  readonly pieces: number;
  /** Which fighter carried it out of the battle, and whether that took both arms; nobody told of a mission's pay, or in an older save. */
  readonly by: string | null;
  readonly inBothArms: boolean;
  /** Whether it is what the mission pays. */
  readonly isPay: boolean;
  /** Whether it is what the client was brought and takes home for the band, so that it is neither paid nor sold. */
  readonly isTakenHome: boolean;
  readonly name: string;
  /** Where it came from and went. */
  readonly detail: string;
  /** What it brought into the coffer. */
  readonly funds: number;
  /** That in words, such as "+24". */
  readonly amount: string;
}

/** Whoever had the mission done, who waits for the band to come back from it. */
export interface ClientModel {
  /** Who they are among those who live in the camps. */
  readonly villagerId: string;
  readonly name: string;
  readonly trade: string;
  /** What is told of them until the band has come before them, and after that. */
  readonly waits: string;
  readonly verdict: string;
  /** Whether what they asked for is done. */
  readonly isServed: boolean;
  /** The thing they are handed, by its prop, and which fighter brought it, where that is known; null where there is none to hand over. */
  readonly takes: { readonly propId: string; readonly broughtBy: string | null } | null;
}

/** What became of a fighter who fell: gone for good, marked for good, laid up for a while, or none the worse. */
export type Fate = "dead" | "scarred" | "wounded" | "recovered";

export interface FallenModel extends VeteranModel {
  readonly fate: Fate;
  /** What befell them, such as "Cracked skull", and what it means for the band. */
  readonly verdict: string;
  readonly consequence: string;
  /** The lasting injury it left them with, by id, which shows on their figure from then on; null for none. */
  readonly scar: string | null;
}

/** How a battle ended for the band. */
export type BattleOutcome = "won" | "lost" | "draw";

export interface AftermathScreenModel {
  readonly kind: "aftermath";
  /** Tells one battle from another. */
  readonly battleId: string;
  readonly warbandType: string;
  readonly title: string;
  /** The mission fought for, if it was for one. */
  readonly mission: MissionNameModel | null;
  readonly outcome: BattleOutcome;
  readonly summary: string;
  /** All that is told of everybody who fought, as in camp, but with nothing to be done about it here. */
  readonly cards: readonly RosterRowModel[];
  /** Where it was fought, where that is known. */
  readonly battlefield: string | null;
  readonly abilities: readonly { readonly name: string; readonly when: string }[];
  /** What the weaker band got on top, in words. */
  readonly underdog: string | null;
  /** How many fell of those who went, such as "3 of 6 fell". */
  readonly fellLabel: string;
  /** What they found out on it, such as a way further down into hell; null for nothing. */
  readonly discovery: string | null;
  /** Who leads the band now that its leader is dead; null while the leader lives. */
  readonly succession: string | null;
  /** Those who fell, the worst off first. */
  readonly fallen: readonly FallenModel[];
  /** Those who stood to the end. */
  readonly standing: readonly VeteranModel[];
  readonly loot: readonly LootLineModel[];
  readonly client: ClientModel | null;
  /** All the funds gained, loot and bonuses alike. */
  readonly total: {
    readonly label: string;
    readonly funds: number;
    readonly currency: string;
    /** What is said in place of a sum where nothing came of it. */
    readonly ifNothing: string;
  };
  readonly upkeepNote: string;
  /** What opens and closes the sheet with all there is to know, and whether it is open. */
  readonly details: { readonly open: ActionModel; readonly close: ActionModel; readonly isOpen: boolean };
  readonly statistics: ActionModel;
  readonly continue: ActionModel;
  /** The drolleries to be seen now, by id. */
  readonly drolleries: readonly string[];
}
