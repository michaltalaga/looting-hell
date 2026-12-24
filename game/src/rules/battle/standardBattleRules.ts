import type { BattleFighter } from "../../domain/battle/battleState";
import type { BattleRules, StrikeOutcome } from "../../domain/battle/ports/battleRules";
import type { RandomSource } from "../../domain/ports/randomSource";
import { chance } from "../../domain/ports/randomSource";
import type { Stats } from "../../domain/model/stats";
import { MOVE, TOUGHNESS, WOUNDS } from "../standard/stats";
import { BLOW_LANDS_AFTER } from "./strikeMoments";

/** Metres a second a fighter walks for each point of Move. */
const SPEED_PER_MOVE = 0.4;
/** How close a fighter must be to strike, in metres between the two. */
const MELEE_REACH = 1.1;
/** Seconds between one fighter's strikes. */
const STRIKE_INTERVAL = 1.3;
/** The chance of a hit, or of a hit wounding, when the two numbers compared are equal. */
const EVEN_CHANCE = 0.5;
/** How much each point of difference between the numbers changes that chance. */
const CHANCE_PER_POINT = 0.1;
const LOWEST_CHANCE = 0.1;
const HIGHEST_CHANCE = 0.9;
/** Wounds a blow takes until weapons' Damage reaches the battle: about what a Warcry weapon does in one go. */
const WOUNDS_PER_HIT = 6;
/** The Strength of every blow until fighters bring their weapons' numbers into battle. */
const BLOW_STRENGTH = 3;
/** A bomb hurts anyone within this many metres; at its middle it takes up to this many wounds, the most a Warcry fighter has. */
const BLAST_REACH = 4;
const BLAST_WOUNDS = 30;

const stat = (fighter: BattleFighter, id: string) => fighter.stats[id] ?? 0;

/** The chance that one number beats another: even when equal, better by a step for each point ahead. */
function contest(attack: number, defence: number): number {
  return Math.min(HIGHEST_CHANCE, Math.max(LOWEST_CHANCE, EVEN_CHANCE + (attack - defence) * CHANCE_PER_POINT));
}

/** Placeholder numbers for a first real-time fight: a blow's Strength against Toughness to wound; a bomb hurts less the further off. */
export class StandardBattleRules implements BattleRules {
  wounds(stats: Stats): number {
    return Math.max(1, stats[WOUNDS.id] ?? 0);
  }

  speed(fighter: BattleFighter): number {
    return stat(fighter, MOVE.id) * SPEED_PER_MOVE;
  }

  reach(_fighter: BattleFighter): number {
    return MELEE_REACH;
  }

  strikeInterval(_fighter: BattleFighter): number {
    return STRIKE_INTERVAL;
  }

  blowLandsAfter(_fighter: BattleFighter): number {
    return BLOW_LANDS_AFTER;
  }

  strike(_attacker: BattleFighter, defender: BattleFighter, edge: number, random: RandomSource): StrikeOutcome {
    if (!chance(random, contest(BLOW_STRENGTH + edge, stat(defender, TOUGHNESS.id)))) return { result: "missed", wounds: 0 };
    return { result: "wounded", wounds: WOUNDS_PER_HIT };
  }

  blast(distance: number): number {
    return distance >= BLAST_REACH ? 0 : Math.ceil(BLAST_WOUNDS * (1 - distance / BLAST_REACH));
  }
}
