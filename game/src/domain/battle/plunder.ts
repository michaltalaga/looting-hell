import type { Bulk } from "../model/loot";
import type { BattleFighter, BattleFighterId, BattleState, SideId } from "./battleState";
import type { Point } from "./point";

/** A thing worth taking that lies somewhere on the board until somebody takes it up, or that somebody has on them. */
export interface Find {
  readonly id: string;
  /** What it is, and how much of that: one, or for a chest of coins so many of them. */
  readonly lootId: string;
  readonly amount: number;
  /** Its name with an article, such as "the silver chalice", as it stands within a sentence. */
  readonly name: string;
  /** The prop it is drawn as. */
  readonly propId: string;
  readonly bulk: Bulk;
  /** What it comes to in the funds as it is, before anything at home raises that. */
  readonly worth: number;
  /** Whether it is for the band's camp and never sold: they know where it is from the first, as they came for it. */
  readonly forCamp?: boolean;
  /** The cell it lies on; while somebody has it, the one it was taken up from. */
  readonly at: Point;
  readonly carrierId: BattleFighterId | null;
  /** Whether any of those who take it has seen it yet: nobody knows of it before. */
  readonly isKnown?: boolean;
  /** Whether it has come home from the battle, which is over, with whoever has it. */
  readonly isHome?: boolean;
}

/** All that there is to be taken in a battle besides what a side has come for, and whose fighters take it. */
export interface Plunder {
  readonly sideId: SideId;
  /** The cells it is carried out over, where that side came in. */
  readonly wayOut: readonly Point[];
  readonly finds: readonly Find[];
}

type Plundered = Pick<BattleState, "plunder">;

/** Everything of it that lies there for somebody to take up. */
export function lyingFinds({ plunder }: Plundered): readonly Find[] {
  return plunder?.finds.filter(({ carrierId }) => carrierId === null) ?? [];
}

/** Those of these that anybody who takes them has seen. */
export function knownFinds(finds: readonly Find[]): readonly Find[] {
  return finds.filter(({ isKnown }) => isKnown);
}

/** Which of two a band takes first: what its camp waits for, then the dearer one. */
export const dearerFirst = (one: Find, other: Find): number => Number(other.forCamp ?? false) - Number(one.forCamp ?? false) || other.worth - one.worth;

export function findOf({ plunder }: Plundered, id: string): Find | null {
  return plunder?.finds.find((find) => find.id === id) ?? null;
}

/** All that has come home from a battle that is over. */
export function findsHome({ plunder }: Plundered): readonly Find[] {
  return plunder?.finds.filter(({ isHome }) => isHome) ?? [];
}

/** What a fighter has on them. */
export function carriedBy({ plunder }: Plundered, { id }: Pick<BattleFighter, "id">): readonly Find[] {
  return plunder?.finds.filter(({ carrierId }) => carrierId === id) ?? [];
}

/** What a fighter carries in both hands, so that they can neither strike nor take anything else into them; null while these are free. */
export function inBothHands(battle: Plundered, fighter: Pick<BattleFighter, "id">): Find | null {
  return carriedBy(battle, fighter).find(({ bulk }) => bulk === "hands") ?? null;
}

/** The battle with nobody having anything in both hands, as if they had put it down. */
export function withHandsFree<Battle extends Plundered>(battle: Battle): Battle {
  const { plunder } = battle;
  return plunder ? { ...battle, plunder: { ...plunder, finds: plunder.finds.filter(({ bulk, carrierId }) => bulk !== "hands" || carrierId === null) } } : battle;
}
