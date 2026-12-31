/** A value an ability or an effect can be configured with. It must survive saving. */
export type Param = string | number | boolean;

export type Params = Readonly<Record<string, Param>>;

/** An ability as content declares it: a stable name and its parameters, no scope yet. */
export interface AbilityGrant {
  readonly id: string;
  readonly params?: Params;
  /** The level from which on a fighter has it; none given: from the first. */
  readonly fromLevel?: number;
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

/** What an ability does on the battlefield: which kind of trait it is there, with which weapons in hand, by their ids, and its numbers. None named: it works whatever is in hand. */
export interface TraitDefinition {
  readonly kind: string;
  readonly with?: readonly string[];
  readonly params?: Params;
}

/** An ability's words, and what using it costs. Part of a theme's content. */
export interface AbilityDefinition {
  readonly id: string;
  readonly name: string;
  /** What it does, for the player to read. A number of its trait stands in it by its name, as "{points}", so that the two never differ. */
  readonly rule: string;
  /** Nothing when not given. */
  readonly cost?: AbilityCost;
  /** What it does in a battle on the board; none: nothing there yet. */
  readonly trait?: TraitDefinition;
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

/** Those of a fighter's abilities they have at this level, the first being 1. */
export function abilitiesAt(level: number, grants: readonly AbilityGrant[]): readonly AbilityGrant[] {
  return grants.filter(({ fromLevel = 1 }) => fromLevel <= level);
}

/** What a fighter of this level brings into battle of these abilities. */
export function referencesOf(fighterId: string, level: number, grants: readonly AbilityGrant[]): readonly AbilityReference[] {
  return abilitiesAt(level, grants).map((grant) => referenceFrom(grant, fighterScope(fighterId)));
}

/** An ability's rule with its numbers in it, as whoever was granted it with these has them. */
export function ruleOf({ rule, trait }: Pick<AbilityDefinition, "rule" | "trait">, params: Params = {}): string {
  const numbers: Params = { ...trait?.params, ...params };
  return rule.replaceAll(/\{(\w+)\}/g, (as, name: string) => String(numbers[name] ?? as));
}

/** What a thing in hand adds to whoever's own these are: nothing that they do in a way of their own with it. */
export function lentTo(own: readonly AbilityDefinition[], itemId: string, ofItem: readonly AbilityDefinition[]): readonly AbilityDefinition[] {
  const outdone = (kind: string) => own.some(({ trait }) => trait?.kind === kind && (!trait.with || trait.with.includes(itemId)));
  return ofItem.filter(({ trait }) => !trait || !outdone(trait.kind));
}

/** Those abilities on offer that aren't among one's own. */
export function lacking(own: readonly AbilityGrant[], offered: readonly AbilityGrant[]): readonly AbilityGrant[] {
  return offered.filter((grant) => !own.some((known) => known.id === grant.id));
}
