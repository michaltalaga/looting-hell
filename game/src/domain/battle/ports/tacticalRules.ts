import type { Stats } from "../../model/stats";
import type { RandomSource } from "../../ports/randomSource";
import type { BattleFighter, BattleState } from "../battleState";
import type { Find } from "../plunder";
import type { Point } from "../point";
import type { Trait } from "../trait";
import type { Weapon } from "../weapon";
import type { Goal } from "./goal";
import type { GridSpace } from "./gridSpace";
import type { TraitKind } from "./traitKind";
import type { Effort, TurnAllowance, TurnMeans } from "./turnAllowance";
import type { TurnOrder } from "./turnOrder";
import type { WalkStop } from "./walkStop";

/** What one blow or shot may do: what it costs, its chance to hit, and the wounds of a hit, as many from the least to the most as likely as any other. */
export interface StrikeOdds {
  readonly weapon: Weapon;
  /** The action points it takes. */
  readonly points: number;
  /** Those that the next one with the same weapon takes, where that isn't as many. */
  readonly again?: number;
  /** The trait asked for, where it is no plain blow. */
  readonly trait?: Trait;
  readonly hitChance: number;
  readonly damage: { readonly least: number; readonly most: number };
}

/** The blows somebody would strike at an enemy with all they have left. */
export interface StrikePlan {
  /** The one to strike now. */
  readonly first: StrikeOdds;
  /** The wounds that all of them take on average, no more than the enemy has left. */
  readonly wounds: number;
  /** The action points all of them take. */
  readonly points: number;
}

/** How one who keeps watch notices somebody: sees them ahead, or hears them close behind. */
export type Notice = "seen" | "heard";

/** The numbers of a turn-based battle on a grid: how far fighters walk and see, how far weapons strike, and what a strike does. */
export interface TacticalRules {
  /** How many wounds a fighter with these stats starts a battle with. */
  wounds(stats: Stats): number;
  /** What a fighter with no weapon strikes with. */
  readonly unarmed: Weapon;
  /** What a fighter has for a turn, with whatever heavy they go along with. */
  means(fighter: BattleFighter, battle: Pick<BattleState, "prize" | "plunder">): TurnMeans;
  /** Whether somebody who has these things on them can take this one as well. */
  hasRoomFor(carried: readonly Pick<Find, "bulk">[], another: Pick<Find, "bulk">): boolean;
  /** Whether a fighter sees somebody, or something that lies there: near enough, and nothing tall between them. */
  sees(viewer: BattleFighter, target: Pick<BattleFighter, "at">, space: GridSpace): boolean;
  /** How many cells away one who keeps watch notices anybody at the most. */
  readonly noticesWithin: number;
  /** How one who keeps watch notices somebody who walks about on this cell; null where they don't. `share`: up to which share of the usual distance, for one who is hard to notice. */
  notices(watcher: BattleFighter, cell: Point, space: GridSpace, share?: number): Notice | null;
  /** How many cells away a weapon strikes at the most. */
  range(weapon: Weapon): number;
  /** The action points that a blow or a shot with this weapon takes, once it is loaded, where it is one that has to be. */
  cost(weapon: Weapon): number;
  /** Which of these weapons, all of them the attacker's, strike the defender from where the two are. */
  reaching(weapons: readonly Weapon[], where: Omit<StrikeSituation, "weapon">): readonly Weapon[];
  /** From how many cells away a strike with this weapon is heard, walls or no walls. */
  loudness(weapon: Weapon): number;
  /** What striking this defender with this weapon may do, with the attacker's edge (from flanking and the like; may be less than 0), which counts as so much more skill. */
  odds(weapon: Weapon, attacker: BattleFighter, defender: BattleFighter, edge: number): StrikeOdds;
  /** What striking a thing with this weapon may do: it can't be missed, and wears no armour. */
  oddsAtThing(weapon: Weapon, attacker: BattleFighter): StrikeOdds;
  /** Which of the strikes that a fighter's weapons allow they make, one after the other, at somebody with this many wounds left; null where none is to be had for what they have left. */
  plan(strikes: readonly StrikeOdds[], woundsLeft: number, effort: Effort): StrikePlan | null;
  /** Rolls a strike with the battle's dice: the wounds it takes, or null where it misses. */
  strike(odds: StrikeOdds, random: RandomSource): number | null;
}

/** What a strike's edges look at: the battle, who strikes whom, and with what. */
export interface StrikeSituation {
  readonly battle: BattleState;
  readonly attacker: BattleFighter;
  readonly defender: BattleFighter;
  readonly weapon: Weapon;
  readonly space: GridSpace;
}

/** One thing that gives a strike an edge, such as flanking: asked in turn, their edges added up. Hooks, so new ones plug in. */
export type StrikeEdge = (situation: StrikeSituation) => number;

/** What a turn-based battle's rules work with: its grid, its numbers, its edges, the kinds of traits there are, what ends a walk, whose turn it is, what a turn allows and what a side may win by. */
export interface TacticalKnowledge {
  readonly space: GridSpace;
  readonly tactics: TacticalRules;
  readonly edges: readonly StrikeEdge[];
  readonly traits: readonly TraitKind[];
  readonly stops: readonly WalkStop[];
  readonly turns: TurnOrder;
  readonly allowance: TurnAllowance;
  /** What a side may be out for, the first thing first. */
  readonly goals: readonly Goal[];
}
