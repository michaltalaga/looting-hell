import type { BattleFighter, BattleFighterId, BattleState, SideId } from "./battleState";
import { isStanding } from "./battleState";

/** The first side's permit being asked for or read: until that is over nothing else goes on. */
export interface PermitShown {
  /** Who asks for it and reads it, and whom of the first side they have it from. */
  readonly by: BattleFighterId;
  readonly to: BattleFighterId;
  /** All who come up with the one who asks, that one among them. */
  readonly who: readonly BattleFighterId[];
  /** They come up to have it handed to them, or have it in their hands. */
  readonly stage: "asked" | "read";
  /** For how many seconds that goes on, at most. */
  readonly left: number;
}

/** Those who keep watch, but fight nobody of the first side who has its permit in order, unless they are attacked. */
export interface PermitDue {
  /** Those who have yet to see it: they ask for it as they notice somebody. */
  readonly asking: readonly BattleFighterId[];
  /** Those who have seen it: they notice nobody any more. */
  readonly letBy: readonly BattleFighterId[];
  readonly shown: PermitShown | null;
}

/** What there is of a battle that says who minds a permit. */
export interface Permitted {
  readonly permit?: PermitDue;
}

/** Whether somebody goes by the first side's permit alone, seen already or yet to be: fights and noises are no business of theirs. */
export function goesByPermit({ permit }: Permitted, id: BattleFighterId): boolean {
  return permit !== undefined && (permit.asking.includes(id) || permit.letBy.includes(id));
}

/** Whether somebody has seen the permit, and lets the first side pass. */
export function letsBy({ permit }: Permitted, id: BattleFighterId): boolean {
  return permit?.letBy.includes(id) === true;
}

/** The enemies of a side who still stand there and let it pass. */
export function lettingBy(state: Permitted & { readonly battle: Pick<BattleState, "fighters"> }, sideId: SideId): readonly BattleFighter[] {
  return state.battle.fighters.filter((fighter) => fighter.sideId !== sideId && isStanding(fighter) && letsBy(state, fighter.id));
}

/** Whether everybody of the enemies of a side who still stands there lets it pass, and somebody does. */
export function isLetByAll(state: Permitted & { readonly battle: Pick<BattleState, "fighters"> }, sideId: SideId): boolean {
  const letBy = lettingBy(state, sideId);
  return letBy.length > 0 && letBy.length === state.battle.fighters.filter((fighter) => fighter.sideId !== sideId && isStanding(fighter)).length;
}

/** The same with these going by it no more, as somebody has attacked them. */
export function withoutPermit({ asking, letBy, shown }: PermitDue, ids: readonly BattleFighterId[]): PermitDue {
  const others = (of: readonly BattleFighterId[]) => of.filter((id) => !ids.includes(id));
  return { asking: others(asking), letBy: others(letBy), shown };
}
