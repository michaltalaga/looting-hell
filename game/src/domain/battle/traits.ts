import type { BattleFighter } from "./battleState";
import type { TacticalKnowledge } from "./ports/tacticalRules";
import type { BlowSituation, TraitKind } from "./ports/traitKind";
import type { Trait } from "./trait";
import type { Weapon } from "./weapon";

type Kinds = Pick<TacticalKnowledge, "traits">;

/** A trait with what its kind does. */
export interface WorkingTrait {
  readonly trait: Trait;
  readonly kind: TraitKind;
}

const NONE: readonly never[] = [];

/** All that a fighter has of their own with this weapon in hand, and the weapon itself. Of two of one kind theirs counts: they know better what to do with it. */
export function traitsWith(fighter: Pick<BattleFighter, "traits">, weapon: Weapon, { traits: kinds }: Kinds): readonly WorkingTrait[] {
  if (!fighter.traits && !weapon.traits) return NONE;
  const own = (fighter.traits ?? NONE).filter((trait) => !trait.with || trait.with.includes(weapon.id));
  const ofWeapon = (weapon.traits ?? NONE).filter(({ kind }) => !own.some((trait) => trait.kind === kind));
  return [...own, ...ofWeapon].flatMap((trait) => {
    const kind = kinds.find(({ id }) => id === trait.kind);
    return kind ? [{ trait, kind }] : [];
  });
}

/** Those of them at work in a blow: all that need no asking, and the one asked for, if one is. */
export function traitsInBlow(fighter: BattleFighter, weapon: Weapon, knowledge: Kinds, asked?: Trait): readonly WorkingTrait[] {
  return traitsWith(fighter, weapon, knowledge).filter(({ trait, kind }) => !kind.asked || trait.id === asked?.id);
}

/** Those whom a blow strikes besides the one it is aimed at. */
export function othersStruck(blow: BlowSituation, knowledge: Kinds, asked?: Trait): readonly BattleFighter[] {
  return traitsInBlow(blow.attacker, blow.weapon, knowledge, asked).flatMap(({ trait, kind }) => kind.alsoStruck?.(trait, blow) ?? NONE);
}

/** Whether somebody has a trait of this kind of their own, whatever they hold. */
export function isOfKind({ traits }: Pick<BattleFighter, "traits">, kind: string): boolean {
  return traits?.some((trait) => trait.kind === kind) ?? false;
}

/** The action points it takes this fighter to load the weapon again; 0 for one that isn't loaded. */
export function loadingOf(fighter: BattleFighter, weapon: Weapon, knowledge: Kinds): number {
  return traitsWith(fighter, weapon, knowledge).reduce((sum, { trait, kind }) => sum + (kind.loading?.(trait) ?? 0), 0);
}

/** How many metres away somebody may be for this trait to be done to them; undefined: as far as the weapon reaches. */
export function withinOf(trait: Trait, { traits: kinds }: Kinds): number | undefined {
  return kinds.find(({ id }) => id === trait.kind)?.within?.(trait);
}

/** Up to which share of the usual distance this one is noticed by those who keep watch. */
export function noticedShare({ traits = NONE }: Pick<BattleFighter, "traits">, { traits: kinds }: Kinds): number {
  return traits.reduce((share, trait) => share * (kinds.find(({ id }) => id === trait.kind)?.noticedWithin?.(trait) ?? 1), 1);
}
