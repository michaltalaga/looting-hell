import type { BattleFighter, BattleState } from "../../../domain/battle/battleState";
import type { GridSpace } from "../../../domain/battle/ports/gridSpace";
import type { Notice, StrikeOdds, StrikeRoll, StrikeSituation, TacticalRules } from "../../../domain/battle/ports/tacticalRules";
import type { Find } from "../../../domain/battle/plunder";
import { inBothHands } from "../../../domain/battle/plunder";
import type { Point } from "../../../domain/battle/point";
import { expectedWounds } from "../../../domain/battle/strikes";
import { burdensOf } from "../../../domain/battle/thingsLying";
import type { Weapon } from "../../../domain/battle/weapon";
import type { Bulk } from "../../../domain/model/loot";
import type { Stats } from "../../../domain/model/stats";
import type { RandomSource } from "../../../domain/ports/randomSource";
import { ATTACKS, CRITICAL, DAMAGE, MOVE, NOISE, RANGE, STRENGTH, TOUGHNESS, WOUNDS } from "../../standard/stats";

/** Cells a fighter walks in an activation for each point of Move. */
const STEPS_PER_MOVE = 1;
/** The share of those that are left to whoever goes along with something heavy, for each such thing. */
const LADEN = 2 / 3;
/** How many things of each size one fighter carries. */
const ROOM: Readonly<Record<Bulk, number>> = { pocket: 3, hands: 1 };
/** How many cells away a fighter sees at night, where nothing blocks its view. */
const SIGHT_RANGE = 11;
/** How many cells ahead one who keeps watch notices somebody, and how many behind their back: fewer than others see them from, so they can be watched and come up to. */
const NOTICED_AHEAD = 7;
const NOTICED_BEHIND = 3;
/** How many cells away a blow is heard with a weapon that doesn't say. */
const USUAL_NOISE = 20;
/** The chance an attack hits when its Strength, edge included, equals the defender's Toughness. */
const EVEN_HIT_CHANCE = 0.5;
/** How much each point of Strength over Toughness, or under it, changes that chance. */
const HIT_CHANCE_PER_POINT = 0.1;
const LOWEST_HIT_CHANCE = 0.1;
const HIGHEST_HIT_CHANCE = 0.9;
/** The chance any attack is a critical hit, the same for everyone: a six on a die. */
const CRITICAL_CHANCE = 1 / 6;

/** What a fighter with no weapon strikes with. */
const BARE_HANDS: Weapon = { id: "bare-hands", name: "Bare hands", stats: { [RANGE.id]: 1, [ATTACKS.id]: 2, [STRENGTH.id]: 2, [DAMAGE.id]: 1, [CRITICAL.id]: 2, [NOISE.id]: 10 } };

const stat = (stats: Stats, id: string) => stats[id] ?? 0;

/**
 * Placeholder numbers for a turn-based fight, inspired by Warcry: Move in cells, sight at night, and a
 * weapon's attacks each hitting by its Strength against the defender's Toughness, a sixth of them critical.
 */
export class StandardTacticalRules implements TacticalRules {
  readonly unarmed = BARE_HANDS;

  wounds(stats: Stats): number {
    return Math.max(1, stat(stats, WOUNDS.id));
  }

  steps(fighter: BattleFighter, battle: Pick<BattleState, "prize" | "plunder">): number {
    return Math.max(1, Math.ceil(stat(fighter.stats, MOVE.id) * STEPS_PER_MOVE * LADEN ** burdensOf(battle, fighter)));
  }

  hasRoomFor(carried: readonly Pick<Find, "bulk">[], { bulk }: Pick<Find, "bulk">): boolean {
    return carried.filter((one) => one.bulk === bulk).length < ROOM[bulk];
  }

  sees(viewer: BattleFighter, target: Pick<BattleFighter, "at">, space: GridSpace): boolean {
    return space.distance(viewer.at, target.at) <= SIGHT_RANGE && space.canSee(viewer.at, target.at);
  }

  get noticesWithin(): number {
    return Math.max(NOTICED_AHEAD, NOTICED_BEHIND);
  }

  notices({ at, facing }: BattleFighter, cell: Point, space: GridSpace): Notice | null {
    const isAhead = facing.x * (cell.x - at.x) + facing.z * (cell.z - at.z) >= 0;
    if (space.distance(at, cell) > (isAhead ? NOTICED_AHEAD : NOTICED_BEHIND) || !space.canSee(at, cell)) return null;
    return isAhead ? "seen" : "heard";
  }

  range(weapon: Weapon): number {
    return Math.max(1, stat(weapon.stats, RANGE.id));
  }

  /** None while something is in both their hands; any at one next to them with no wall between the two, and beyond that only those whose range covers it, while they see whom they strike. */
  reaching(weapons: readonly Weapon[], { battle, attacker, defender, space }: Omit<StrikeSituation, "walked">): readonly Weapon[] {
    const distance = space.distance(attacker.at, defender.at);
    const longEnough = weapons.filter((weapon) => distance <= this.range(weapon));
    // What takes the longest to tell comes last: what stands between the two.
    if (longEnough.length === 0 || inBothHands(battle, attacker)) return [];
    return space.touches(attacker.at, defender.at) || this.sees(attacker, defender, space) ? longEnough : [];
  }

  loudness(weapon: Weapon): number {
    return weapon.stats[NOISE.id] ?? USUAL_NOISE;
  }

  odds(weapon: Weapon, defender: BattleFighter, edge: number): StrikeOdds {
    const lead = stat(weapon.stats, STRENGTH.id) + edge - stat(defender.stats, TOUGHNESS.id);
    const hitChance = Math.min(HIGHEST_HIT_CHANCE, Math.max(LOWEST_HIT_CHANCE, EVEN_HIT_CHANCE + lead * HIT_CHANCE_PER_POINT));
    return {
      weapon,
      attacks: Math.max(1, stat(weapon.stats, ATTACKS.id)),
      hitChance,
      criticalChance: Math.min(CRITICAL_CHANCE, hitChance),
      damage: stat(weapon.stats, DAMAGE.id),
      criticalDamage: stat(weapon.stats, CRITICAL.id),
    };
  }

  /** The one that takes the most wounds on average; of equals, the first. */
  pick(strikes: readonly StrikeOdds[]): StrikeOdds | null {
    return strikes.reduce<StrikeOdds | null>((best, odds) => (!best || expectedWounds(odds) > expectedWounds(best) ? odds : best), null);
  }

  strike(odds: StrikeOdds, random: RandomSource): StrikeRoll {
    let hits = 0;
    let criticals = 0;
    let wounds = 0;
    for (let attack = 0; attack < odds.attacks; attack += 1) {
      const roll = random.next();
      if (roll < odds.criticalChance) {
        criticals += 1;
        wounds += odds.criticalDamage;
      } else if (roll < odds.hitChance) wounds += odds.damage;
      if (roll < odds.hitChance) hits += 1;
    }
    return { hits, criticals, wounds };
  }
}
