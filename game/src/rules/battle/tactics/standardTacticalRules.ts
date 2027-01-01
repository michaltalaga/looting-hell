import { ailmentOf } from "../../../domain/battle/ailments";
import type { BattleFighter, BattleState } from "../../../domain/battle/battleState";
import type { GridSpace } from "../../../domain/battle/ports/gridSpace";
import type { Notice, StrikeOdds, StrikePlan, StrikeSituation, TacticalRules } from "../../../domain/battle/ports/tacticalRules";
import type { Effort, TurnMeans } from "../../../domain/battle/ports/turnAllowance";
import type { Find } from "../../../domain/battle/plunder";
import { inBothHands } from "../../../domain/battle/plunder";
import type { Point } from "../../../domain/battle/point";
import { METRES_A_STEP } from "../../../domain/battle/point";
import { burdensOf } from "../../../domain/battle/thingsLying";
import type { Weapon } from "../../../domain/battle/weapon";
import type { Bulk } from "../../../domain/model/loot";
import type { Stats } from "../../../domain/model/stats";
import type { RandomSource } from "../../../domain/ports/randomSource";
import { ARMOUR, BURDEN, DAMAGE, FIGHT, MOST_DAMAGE, MOVE, NOISE, ORDINARY_HUMAN, POINTS, RANGE, SHOOT, STRENGTH, WEAPON_POINTS, WOUNDS, isShot } from "../../standard/stats";
import { planOfBlows } from "./planOfBlows";

/** The share of their steps that is left to whoever goes along with something heavy, for each such thing. */
const LADEN = 2 / 3;
/** How many things of each size one fighter carries. */
const ROOM: Readonly<Record<Bulk, number>> = { pocket: 3, hands: 1 };
/** How many cells away a fighter sees at night, where nothing blocks its view. */
const SIGHT_RANGE = 11;
/** How many cells ahead one who keeps watch notices somebody, and how many behind their back: fewer than others see them from, so they can be watched and come up to. */
const NOTICED_AHEAD = 7;
const NOTICED_BEHIND = 3;
/** The chance that a blow hits somebody who fights as well as whoever strikes it, or a shot from somebody who shoots passably. */
const EVEN_HIT_CHANCE = 0.7;
const PASSABLE_SHOT = 5;
/** How much each point of skill more, or less, changes that chance. */
const HIT_CHANCE_PER_POINT = 0.1;
const LOWEST_HIT_CHANCE = 0.1;
const HIGHEST_HIT_CHANCE = 0.95;
/** How much harder, or softer, a blow is for each point of Strength that sets whoever strikes it apart from an ordinary human. */
const DAMAGE_PER_STRENGTH = 0.1;
/** What gets through any armour. */
const LEAST_DAMAGE = 1;

/** What a fighter with no weapon strikes with. */
const BARE_HANDS: Weapon = { id: "bare-hands", name: "Bare hands", stats: { [WEAPON_POINTS.id]: 2, [DAMAGE.id]: 3, [MOST_DAMAGE.id]: 6, [RANGE.id]: RANGE.min, [NOISE.id]: 12 } };

const stat = (stats: Stats | undefined, { id }: { readonly id: string }) => stats?.[id] ?? 0;

/** What a weapon does in these hands through so much armour: by hand more for the strong. */
function damageThrough(armour: number, { stats }: Weapon, attacker: BattleFighter): StrikeOdds["damage"] {
  const force = isShot(stats) ? 1 : 1 + (stat(attacker.stats, STRENGTH) - stat(ORDINARY_HUMAN, STRENGTH)) * DAMAGE_PER_STRENGTH;
  const through = (damage: number) => Math.max(LEAST_DAMAGE, Math.round(damage * force) - armour);
  return { least: through(stat(stats, DAMAGE)), most: through(Math.max(stat(stats, DAMAGE), stat(stats, MOST_DAMAGE))) };
}

/**
 * Placeholder numbers for a turn-based fight: action points that each take a fighter as far as their Move, sight at night, and
 * blows that hit by one's Fight against the other's, as in Mordheim, or by Shoot alone, for damage within the weapon's range,
 * by hand more for the strong, less what armour takes off it.
 */
export class StandardTacticalRules implements TacticalRules {
  readonly unarmed = BARE_HANDS;

  wounds(stats: Stats): number {
    return Math.max(1, stat(stats, WOUNDS));
  }

  means(fighter: BattleFighter, battle: Pick<BattleState, "prize" | "plunder">): TurnMeans {
    const points = Math.max(1, stat(fighter.stats, POINTS));
    const share = LADEN ** burdensOf(battle, fighter) * (ailmentOf(fighter, "lamed")?.amount ?? 1);
    return { points, steps: ((points * stat(fighter.stats, MOVE)) / METRES_A_STEP) * share };
  }

  hasRoomFor(carried: readonly Pick<Find, "bulk">[], { bulk }: Pick<Find, "bulk">): boolean {
    return carried.filter((one) => one.bulk === bulk).length < ROOM[bulk];
  }

  /** Whoever is within arm's reach is seen round the corner of whatever stands there too: or two could face each other there for good, neither striking somebody they don't see nor walking on past somebody in reach. */
  sees(viewer: BattleFighter, target: Pick<BattleFighter, "at">, space: GridSpace): boolean {
    return space.touches(viewer.at, target.at) || (space.distance(viewer.at, target.at) <= SIGHT_RANGE && space.canSee(viewer.at, target.at));
  }

  get noticesWithin(): number {
    return Math.max(NOTICED_AHEAD, NOTICED_BEHIND);
  }

  notices({ at, facing }: BattleFighter, cell: Point, space: GridSpace, share = 1): Notice | null {
    const isAhead = facing.x * (cell.x - at.x) + facing.z * (cell.z - at.z) >= 0;
    if (space.distance(at, cell) > (isAhead ? NOTICED_AHEAD : NOTICED_BEHIND) * share || !space.canSee(at, cell)) return null;
    return isAhead ? "seen" : "heard";
  }

  /** An arm's length reaches the very next cell, never less. */
  range(weapon: Weapon): number {
    return Math.max(1, stat(weapon.stats, RANGE) / METRES_A_STEP);
  }

  cost(weapon: Weapon): number {
    return Math.max(1, stat(weapon.stats, WEAPON_POINTS));
  }

  /** None while something is in both their hands, and only those whose range covers it, at somebody they see. */
  reaching(weapons: readonly Weapon[], { battle, attacker, defender, space }: Omit<StrikeSituation, "weapon">): readonly Weapon[] {
    const distance = space.distance(attacker.at, defender.at);
    const longEnough = weapons.filter((weapon) => distance <= this.range(weapon));
    // What takes the longest to tell comes last: what stands between the two.
    return longEnough.length > 0 && !inBothHands(battle, attacker) && this.sees(attacker, defender, space) ? longEnough : [];
  }

  loudness(weapon: Weapon): number {
    return stat(weapon.stats, NOISE) / METRES_A_STEP;
  }

  /** Armour helps against what hits, and is in its wearer's way as they ward off blows. */
  odds(weapon: Weapon, attacker: BattleFighter, defender: BattleFighter, edge: number): StrikeOdds {
    const lead = isShot(weapon.stats) ? stat(attacker.stats, SHOOT) - PASSABLE_SHOT : stat(attacker.stats, FIGHT) - stat(defender.stats, FIGHT) + stat(defender.armour, BURDEN);
    return {
      weapon,
      points: this.cost(weapon),
      hitChance: Math.min(HIGHEST_HIT_CHANCE, Math.max(LOWEST_HIT_CHANCE, EVEN_HIT_CHANCE + (lead + edge) * HIT_CHANCE_PER_POINT)),
      damage: damageThrough(stat(defender.armour, ARMOUR), weapon, attacker),
    };
  }

  oddsAtThing(weapon: Weapon, attacker: BattleFighter): StrikeOdds {
    return { weapon, points: this.cost(weapon), hitChance: 1, damage: damageThrough(0, weapon, attacker) };
  }

  plan(strikes: readonly StrikeOdds[], woundsLeft: number, effort: Effort): StrikePlan | null {
    return planOfBlows(strikes, woundsLeft, effort);
  }

  strike({ hitChance, damage: { least, most } }: StrikeOdds, random: RandomSource): number | null {
    return random.next() < hitChance ? least + Math.floor(random.next() * (most - least + 1)) : null;
  }
}
