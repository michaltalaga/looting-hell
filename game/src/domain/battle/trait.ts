import type { AbilityDefinition, AbilityGrant, Params } from "../model/abilities";
import { ruleOf } from "../model/abilities";

/** Something of its own that a fighter, or a weapon, has in battle: which kind of trait it is says what it does, its numbers how much. */
export interface Trait {
  readonly id: string;
  readonly name: string;
  /** What it does, in words for the player. */
  readonly rule: string;
  readonly kind: string;
  /** The weapons it works with, by id; none named: whatever is in hand. */
  readonly with?: readonly string[];
  readonly params: Params;
}

/** One of a trait's numbers; 0 where it says none. */
export function numberOf({ params }: Pick<Trait, "params">, name: string): number {
  const value = params[name];
  return typeof value === "number" ? value : 0;
}

/** What these abilities do in a battle, each with the numbers it was granted with; nothing for one that does nothing there. */
export function traitsFrom(grants: readonly Pick<AbilityGrant, "id" | "params">[], known: readonly AbilityDefinition[]): readonly Trait[] {
  return grants.flatMap(({ id, params }) => {
    const ability = known.find((candidate) => candidate.id === id);
    if (!ability?.trait) return [];
    const { name, trait } = ability;
    return [{ id, name, rule: ruleOf(ability, params), kind: trait.kind, ...(trait.with && { with: trait.with }), params: { ...trait.params, ...params } }];
  });
}
