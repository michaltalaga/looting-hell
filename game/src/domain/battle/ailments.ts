import type { BattleFighter, BattleFighterId } from "./battleState";

/**
 * What a blow may leave somebody with: stunned, they don't act; steady again after that, they can't be stunned until they have;
 * bleeding, they lose blood as each round ends; lamed, they don't get far, and numb, their blows go wide, in the next turn they have.
 */
export type AilmentKind = "stunned" | "steady" | "bleeding" | "lamed" | "numb";

export interface Ailment {
  readonly kind: AilmentKind;
  /** How much of it: the wounds of each round for whoever bleeds, the share of their way left to the lamed, the skill the numb lack. */
  readonly amount?: number;
  /** For how many rounds more; none: until they have had their next turn. */
  readonly rounds?: number;
  /** Who brought it on them. */
  readonly by: BattleFighterId;
}

type Ailing = Pick<BattleFighter, "ails">;

/** What of this kind a fighter suffers from, if they do. */
export function ailmentOf({ ails }: Ailing, kind: AilmentKind): Ailment | undefined {
  return ails?.find((ailment) => ailment.kind === kind);
}

/** Whether a fighter can be stunned: not again before they have acted. */
export function canBeStunned(fighter: Ailing): boolean {
  return !ailmentOf(fighter, "stunned") && !ailmentOf(fighter, "steady");
}

/** The fighter with this as well, in place of any of its kind. */
export function withAilment(fighter: BattleFighter, ailment: Ailment): BattleFighter {
  return withAils(fighter, [...(fighter.ails ?? []).filter(({ kind }) => kind !== ailment.kind), ailment]);
}

/** The fighter as another round begins: whoever has been stunned for long enough comes to. */
export function comingTo(fighter: BattleFighter): BattleFighter {
  const stunned = ailmentOf(fighter, "stunned");
  if (!stunned) return fighter;
  return oneRoundLess(fighter, stunned) ?? withAils(fighter, [...without(fighter, stunned), { kind: "steady", by: stunned.by }]);
}

/** The fighter after losing blood once more: it stops in the end. */
export function havingBled(fighter: BattleFighter): BattleFighter {
  const bleeding = ailmentOf(fighter, "bleeding");
  return bleeding ? (oneRoundLess(fighter, bleeding) ?? withAils(fighter, without(fighter, bleeding))) : fighter;
}

/** The fighter once they have had their turn. */
export function afterTheirTurn(fighter: BattleFighter): BattleFighter {
  const lasting = (fighter.ails ?? []).filter(({ rounds }) => rounds !== undefined);
  return lasting.length === (fighter.ails ?? []).length ? fighter : withAils(fighter, lasting);
}

/** The fighter with all of it over and every weapon loaded, as there is time for that once nobody fights. */
export function recovered(fighter: BattleFighter): BattleFighter {
  if (!fighter.ails && !fighter.unloaded) return fighter;
  const { ails: _ails, unloaded: _unloaded, ...well } = fighter;
  return well;
}

/** Null where that was the last. */
function oneRoundLess(fighter: BattleFighter, ailment: Ailment): BattleFighter | null {
  const rounds = (ailment.rounds ?? 1) - 1;
  return rounds > 0 ? withAilment(fighter, { ...ailment, rounds }) : null;
}

const without = ({ ails = [] }: Ailing, ailment: Ailment): readonly Ailment[] => ails.filter((other) => other !== ailment);

function withAils(fighter: BattleFighter, ails: readonly Ailment[]): BattleFighter {
  if (ails.length > 0) return { ...fighter, ails };
  const { ails: _none, ...well } = fighter;
  return well;
}
