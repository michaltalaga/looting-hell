import type { FighterPricing, PricedFighter } from "../../domain/rules/pricing";
import type { Stats } from "../../domain/model/stats";
import { ATTACKS, CRITICAL, DAMAGE, MOVE, RANGE, STRENGTH, TOUGHNESS, WOUNDS } from "./stats";

// Placeholder weights, in gold, chosen so a horde's fighter costs about 60, an elite one about 120 and a leader more.
const GOLD_PER_MOVE = 1.4;
const GOLD_PER_TOUGHNESS = 4;
const GOLD_PER_WOUND = 2;
const GOLD_PER_ABILITY = 5;
/** A weapon's worth is its Attacks times Strength times the damage of a blow, a critical counting this much of its own. */
const CRITICAL_SHARE = 0.5;
/** How much more a weapon is worth for each hex of Range beyond the next one. */
const REACH_SHARE = 0.07;
const GOLD_PER_WEAPON_POINT = 0.6;
/** A fighter strikes with one weapon at a time, so each weapon after its best is worth this share. */
const SPARE_WEAPON_SHARE = 0.5;
/** Prices are rounded to this many gold. */
const PRICE_STEP = 5;

const stat = (stats: Stats, id: string) => stats[id] ?? 0;

function weaponWorth(weapon: Stats): number {
  const blow = stat(weapon, DAMAGE.id) + stat(weapon, CRITICAL.id) * CRITICAL_SHARE;
  const reach = 1 + REACH_SHARE * Math.max(0, stat(weapon, RANGE.id) - 1);
  return stat(weapon, ATTACKS.id) * stat(weapon, STRENGTH.id) * blow * reach * GOLD_PER_WEAPON_POINT;
}

/** A first price list: gold for each point of a fighter's stats, its best weapon in full and the rest in part, and each ability. */
export class PointsPricing implements FighterPricing {
  price(fighter: PricedFighter): number {
    const { stats } = fighter;
    const own = stat(stats, MOVE.id) * GOLD_PER_MOVE + stat(stats, TOUGHNESS.id) * GOLD_PER_TOUGHNESS + stat(stats, WOUNDS.id) * GOLD_PER_WOUND;
    const [best = 0, ...spare] = fighter.weapons.map(weaponWorth).sort((a, b) => b - a);
    const weapons = best + spare.reduce((sum, worth) => sum + worth * SPARE_WEAPON_SHARE, 0);
    const abilities = fighter.abilities.length * GOLD_PER_ABILITY;
    return Math.round((own + weapons + abilities) / PRICE_STEP) * PRICE_STEP;
  }
}
