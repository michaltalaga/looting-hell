import type { FighterPricing, PricedFighter, PricedWeapon } from "../../domain/rules/pricing";
import type { Stats } from "../../domain/model/stats";
import { loads } from "../battle/traits/loads";
import { DAMAGE, FIGHT, MOST_DAMAGE, MOVE, POINTS, RANGE, SHOOT, STRENGTH, TOUGHNESS, WEAPON_POINTS, WOUNDS, isShot } from "./stats";

// Placeholder weights, in gold, chosen so a horde's fighter costs about 60, an elite one about 120 and a leader more.
/** For each metre a fighter gets in a whole turn. */
const GOLD_PER_METRE = 0.5;
/** For warding off blows; what Fight adds to their own is the weapon's worth. */
const GOLD_PER_FIGHT = 1;
const GOLD_PER_TOUGHNESS = 1;
const GOLD_PER_WOUND = 1.2;
const GOLD_PER_ABILITY = 3;
/** For each point of damage that an action point brings, in hands as good as one point of what they need for it. */
const GOLD_PER_DAMAGE = 0.85;
/** How much more a weapon is worth for each metre it reaches beyond an arm's length. */
const REACH_SHARE = 0.03;
/** A fighter strikes with one weapon at a time, so each weapon after its best is worth this share. */
const SPARE_WEAPON_SHARE = 0.25;
/** Prices are rounded to this many gold. */
const PRICE_STEP = 5;

const stat = (stats: Stats, { id }: { readonly id: string }) => stats[id] ?? 0;

/** What a weapon is worth in these hands: a shot by how well they shoot, a blow by how well they fight and how strong they are, for the action points each takes, loading it again among them. */
function weaponWorth({ stats: weapon, abilities }: PricedWeapon, stats: Stats): number {
  const loading = abilities.reduce((sum, { trait }) => sum + (trait?.kind === loads.id ? Number(trait.params?.["points"] ?? 0) : 0), 0);
  const damage = (stat(weapon, DAMAGE) + stat(weapon, MOST_DAMAGE)) / 2 / Math.max(1, stat(weapon, WEAPON_POINTS) + loading);
  const skill = isShot(weapon) ? stat(stats, SHOOT) : (stat(stats, FIGHT) + stat(stats, STRENGTH)) / 2;
  const reach = 1 + REACH_SHARE * Math.max(0, stat(weapon, RANGE) - RANGE.min);
  return damage * skill * reach * GOLD_PER_DAMAGE;
}

/** A first price list: gold for a fighter's own numbers, its best weapon in full and the rest in part, and each ability. */
export class PointsPricing implements FighterPricing {
  price({ stats, weapons, abilities }: PricedFighter): number {
    const own = stat(stats, POINTS) * stat(stats, MOVE) * GOLD_PER_METRE + stat(stats, FIGHT) * GOLD_PER_FIGHT + stat(stats, TOUGHNESS) * GOLD_PER_TOUGHNESS + stat(stats, WOUNDS) * GOLD_PER_WOUND;
    const [best = 0, ...spare] = weapons.map((weapon) => weaponWorth(weapon, stats)).sort((a, b) => b - a);
    const armed = best + spare.reduce((sum, worth) => sum + worth * SPARE_WEAPON_SHARE, 0);
    return Math.round((own + armed + abilities.length * GOLD_PER_ABILITY) / PRICE_STEP) * PRICE_STEP;
  }
}
