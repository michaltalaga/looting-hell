import { goodsOf } from "../../domain/battle/goods";
import type { BattleEncounter } from "../../domain/contracts/battleEncounter";
import type { BattleReadyRoster, RosterFighter } from "../../domain/contracts/battleReadyRoster";
import type { BattleReport, FighterAction } from "../../domain/contracts/battleReport";
import type { LootTaken } from "../../domain/model/loot";
import type { Theme } from "../../domain/model/theme";
import type { BattleReportSource } from "../../domain/ports/battleReportSource";
import type { RandomSource } from "../../domain/ports/randomSource";
import { chance, pickFrom, rollBetween } from "../../domain/ports/randomSource";

export interface SimulationTuning {
  readonly takenOutChance: number;
  readonly maxTakedowns: number;
  readonly lootCarriedChance: number;
  readonly currencyPerLoot: { readonly min: number; readonly max: number };
  readonly itemChance: number;
  readonly abilityUseChance: number;
  readonly rounds: { readonly min: number; readonly max: number };
  /** How far the rival's rating may be from the warband's, either way. */
  readonly rivalRatingSpread: number;
  readonly drawChance: number;
  /** How much each point of rating advantage shifts the chance of winning. */
  readonly winShiftPerRating: number;
  readonly winChanceLimits: { readonly min: number; readonly max: number };
}

export const STANDARD_SIMULATION: SimulationTuning = {
  takenOutChance: 0.35,
  maxTakedowns: 2,
  lootCarriedChance: 0.4,
  currencyPerLoot: { min: 16, max: 44 },
  itemChance: 0.3,
  abilityUseChance: 0.5,
  rounds: { min: 4, max: 6 },
  rivalRatingSpread: 40,
  drawChance: 0.1,
  winShiftPerRating: 0.005,
  winChanceLimits: { min: 0.15, max: 0.85 },
};

const BASE_WIN_CHANCE = 0.5;
const RIVAL_ID = "rival";
const ID_RADIX = 36;
const ID_RANGE = 1_000_000_000;

/**
 * Stands in for the battle engine until it produces real reports: rolls a plausible battle report
 * against a mission's guards, or else a rival with a rating near the warband's. From a mission won
 * whoever stands brings home one of the things the guards had by them, if they had any.
 */
export class SimulatedBattle implements BattleReportSource {
  private readonly theme: Theme;
  private readonly random: RandomSource;
  private readonly tuning: SimulationTuning;

  constructor(theme: Theme, random: RandomSource, tuning: SimulationTuning = STANDARD_SIMULATION) {
    this.theme = theme;
    this.random = random;
    this.tuning = tuning;
  }

  async fight(roster: BattleReadyRoster, encounter?: BattleEncounter): Promise<BattleReport> {
    const opposition = encounter?.opposition;
    const rivalName = opposition?.name ?? pickFrom(this.random, this.theme.rivals);
    const rivalRating = opposition?.rating ?? Math.max(0, roster.rating + rollBetween(this.random, -this.tuning.rivalRatingSpread, this.tuning.rivalRatingSpread));
    const actions = roster.fighters.flatMap((fighter) => this.actionsOf(roster.warbandId, fighter));
    const id = `sim-${Math.floor(this.random.next() * ID_RANGE).toString(ID_RADIX)}`;
    const winnerWarbandId = this.winner(roster, rivalRating);
    const rounds = rollBetween(this.random, this.tuning.rounds.min, this.tuning.rounds.max);
    const fighters = roster.fighters.map(({ id: fighterId }) => ({ warbandId: roster.warbandId, fighterId, takenOut: chance(this.random, this.tuning.takenOutChance) ? { by: rivalName } : null }));
    const standing = fighters.filter(({ takenOut }) => takenOut === null).map(({ fighterId }) => fighterId);
    return {
      id,
      participants: [
        {
          warbandId: roster.warbandId,
          warbandName: roster.warbandName,
          rating: roster.rating,
          fighterIds: roster.fighters.map((f) => f.id),
        },
        { warbandId: RIVAL_ID, warbandName: rivalName, rating: rivalRating, fighterIds: opposition?.fighters.map((f) => f.id) ?? [] },
      ],
      locationTag: null,
      winnerWarbandId,
      rounds,
      fighters,
      actions,
      loot: [{ warbandId: roster.warbandId, items: encounter ? (winnerWarbandId === roster.warbandId ? this.hoardBroughtBy(standing, encounter) : []) : this.lootFor(actions) }],
      abilitiesUsed: roster.abilities
        .filter(() => chance(this.random, this.tuning.abilityUseChance))
        .map((ability) => ({
          warbandId: roster.warbandId,
          abilityId: ability.id,
          round: rollBetween(this.random, 1, this.tuning.rounds.min),
        })),
      battlefieldDamage: [],
    };
  }

  private winner(roster: BattleReadyRoster, rivalRating: number): string | null {
    if (chance(this.random, this.tuning.drawChance)) return null;
    const limits = this.tuning.winChanceLimits;
    const shifted = BASE_WIN_CHANCE + (roster.rating - rivalRating) * this.tuning.winShiftPerRating;
    return chance(this.random, Math.min(limits.max, Math.max(limits.min, shifted))) ? roster.warbandId : RIVAL_ID;
  }

  private actionsOf(warbandId: string, fighter: RosterFighter): FighterAction[] {
    const takedowns = rollBetween(this.random, 0, this.tuning.maxTakedowns);
    const carried = chance(this.random, this.tuning.lootCarriedChance) ? 1 : 0;
    return [
      ...(takedowns > 0 ? [{ warbandId, fighterId: fighter.id, kind: "takedown", count: takedowns }] : []),
      ...(carried > 0 ? [{ warbandId, fighterId: fighter.id, kind: "lootCarried", count: carried }] : []),
    ];
  }

  private hoardBroughtBy(fighterIds: readonly string[], { hoard }: BattleEncounter): LootTaken[] {
    const goods = hoard ? goodsOf(hoard, this.theme.loot, this.random) : [];
    return fighterIds.flatMap((by, index) => {
      const good = goods[index];
      return good ? [{ lootId: good.loot.id, amount: good.amount, by }] : [];
    });
  }

  private lootFor(actions: readonly FighterAction[]): LootTaken[] {
    const carried = actions.filter((action) => action.kind === "lootCarried").reduce((total, a) => total + a.count, 0);
    const currency = this.theme.loot.find((loot) => loot.kind === "currency");
    const items = this.theme.loot.filter((loot) => loot.kind === "item");
    const range = this.tuning.currencyPerLoot;
    const coins = Array.from({ length: carried }, () => rollBetween(this.random, range.min, range.max)).reduce((a, b) => a + b, 0);
    return [
      ...(currency && coins > 0 ? [{ lootId: currency.id, amount: coins }] : []),
      ...(items.length > 0 && chance(this.random, this.tuning.itemChance) ? [{ lootId: pickFrom(this.random, items).id, amount: 1 }] : []),
    ];
  }
}
