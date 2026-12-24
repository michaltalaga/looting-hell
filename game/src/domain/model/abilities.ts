/** A value an ability or an effect can be configured with. It must survive saving. */
export type Param = string | number | boolean;

export type Params = Readonly<Record<string, Param>>;

/** An ability as content declares it: a stable name and its parameters, no scope yet. */
export interface AbilityGrant {
  readonly id: string;
  readonly params?: Params;
}

/** Who an ability applies to in battle. */
export type AbilityScope = { readonly kind: "warband" } | { readonly kind: "fighters"; readonly fighterIds: readonly string[] };

/**
 * An ability as the battle receives it: a stable name, its parameters and its scope.
 * It carries no source, so the battle can't tell a camp building from the warband's own ability.
 */
export interface AbilityReference {
  readonly id: string;
  readonly params: Params;
  readonly scope: AbilityScope;
}

/** Where an ability came from. Known to the strategic layer only, never sent into battle. */
export type AbilitySource =
  | { readonly kind: "warband" }
  | { readonly kind: "fighter"; readonly fighterId: string }
  | { readonly kind: "equipment"; readonly fighterId: string; readonly equipmentId: string }
  | { readonly kind: "home"; readonly improvementId: string };

export interface SourcedAbility {
  readonly reference: AbilityReference;
  readonly source: AbilitySource;
}

/**
 * What using an ability costs in battle: nothing, for one that always works, or turns of waiting before
 * it can be used again. Another kind of cost, such as uses a battle, is another member.
 */
export type AbilityCost = { readonly kind: "none" } | { readonly kind: "cooldown"; readonly turns: number };

export const ABILITY_COST_KINDS: readonly AbilityCost["kind"][] = ["none", "cooldown"];

/** An ability's words, and what using it costs. Part of a theme's content. */
export interface AbilityDefinition {
  readonly id: string;
  readonly name: string;
  readonly rule: string;
  /** Nothing when not given. */
  readonly cost?: AbilityCost;
}

export function warbandScope(): AbilityScope {
  return { kind: "warband" };
}

export function fighterScope(fighterId: string): AbilityScope {
  return { kind: "fighters", fighterIds: [fighterId] };
}

export function referenceFrom(grant: AbilityGrant, scope: AbilityScope): AbilityReference {
  return { id: grant.id, params: grant.params ?? {}, scope };
}

/** Those abilities on offer that aren't among one's own. */
export function lacking(own: readonly AbilityGrant[], offered: readonly AbilityGrant[]): readonly AbilityGrant[] {
  return offered.filter((grant) => !own.some((known) => known.id === grant.id));
}
