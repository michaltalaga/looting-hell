import { adjustStat } from "../../domain/model/stats";
import type { DraftFighter, MusterDraft } from "../../domain/rules/effects";
import type { RegisteredEffectHandler } from "./effectRegistry";
import { numberParam, optionalStringParam, stringParam } from "./params";

const WHOLE = 100;

function percentOf(amount: number, percent: number): number {
  return Math.round((amount * percent) / WHOLE);
}

/** Makes one kind of recruit (or every recruit) cheaper to hire. */
export const recruitDiscount: RegisteredEffectHandler = {
  kind: "recruitDiscount",
  category: "roster",
  params: { amount: "number", recruitId: "string?" },
  recruitCost(params, cost, recruit) {
    const only = optionalStringParam(params, "recruitId");
    if (only !== undefined && only !== recruit.id) return cost;
    return Math.max(0, cost - numberParam(params, "amount"));
  },
};

/** More places for fighters in the band, as a barracks or a tavern gives. */
export const fighterCapacity: RegisteredEffectHandler = {
  kind: "fighterCapacity",
  category: "roster",
  params: { amount: "number" },
  capacity(params, capacity) {
    return capacity + numberParam(params, "amount");
  },
};

/** Recovering fighters mend faster: so many more missions each mission. Never reaches the battle. */
export const fasterRecovery: RegisteredEffectHandler = {
  kind: "fasterRecovery",
  category: "home",
  params: { missions: "number" },
  recovery(params, missions) {
    return missions + numberParam(params, "missions");
  },
};

/** Scouts report on missions' guards: what is known of them rises to at least this level. Never reaches the battle. */
export const missionIntel: RegisteredEffectHandler = {
  kind: "missionIntel",
  category: "home",
  params: { level: "number" },
  intel(params, level) {
    return Math.max(level, numberParam(params, "level"));
  },
};

/** Takes a percentage off the price of healing. Never reaches the battle. */
export const healDiscount: RegisteredEffectHandler = {
  kind: "healDiscount",
  category: "home",
  params: { percent: "number" },
  healCost(params, cost) {
    return Math.max(0, cost - percentOf(cost, numberParam(params, "percent")));
  },
};

/** Loot sells for a percentage more, coin and things alike. Never reaches the battle. */
export const lootBonus: RegisteredEffectHandler = {
  kind: "lootBonus",
  category: "home",
  params: { percent: "number" },
  lootValue(params, amount) {
    return amount + percentOf(amount, numberParam(params, "percent"));
  },
};

/** Hands a number of items to fighters at muster, in roster order, skipping those who have one. */
export const equipmentGrant: RegisteredEffectHandler = {
  kind: "equipmentGrant",
  category: "roster",
  params: { equipmentId: "string", count: "number" },
  muster(params, draft, context) {
    const equipmentId = stringParam(params, "equipmentId");
    let left = numberParam(params, "count");
    const fighters = draft.fighters.map((fighter) => {
      if (left === 0 || fighter.equipment.some((item) => item.equipmentId === equipmentId)) return fighter;
      left -= 1;
      return {
        ...fighter,
        equipment: [...fighter.equipment, { equipmentId, fromImprovementId: context.improvementId }],
      };
    });
    return { ...draft, fighters };
  },
};

/** Raises a stat for every fighter at muster, or for one kind of recruit only. */
export const statBonus: RegisteredEffectHandler = {
  kind: "statBonus",
  category: "roster",
  params: { statId: "string", amount: "number", recruitId: "string?" },
  muster(params, draft, context) {
    const statId = stringParam(params, "statId");
    const amount = numberParam(params, "amount");
    const only = optionalStringParam(params, "recruitId");
    const definition = context.stats.find((stat) => stat.id === statId);
    if (!definition) throw new Error(`Unknown stat "${statId}"`);
    const boost = (fighter: DraftFighter): DraftFighter =>
      only !== undefined && only !== fighter.recruitId ? fighter : {
        ...fighter,
        stats: adjustStat(fighter.stats, definition, amount),
        statChanges: [...fighter.statChanges, { statId, amount, improvementId: context.improvementId }],
      };
    return { ...draft, fighters: draft.fighters.map(boost) };
  },
};

/** Adds a warband-wide ability reference. Every other parameter is passed on to the ability. */
export const grantAbility: RegisteredEffectHandler = {
  kind: "grantAbility",
  category: "ability",
  params: { abilityId: "string" },
  muster(params, draft, context): MusterDraft {
    const id = stringParam(params, "abilityId");
    const { abilityId: _omitted, ...abilityParams } = params;
    const reference = { id, params: abilityParams, scope: { kind: "warband" } as const };
    return {
      ...draft,
      abilities: [...draft.abilities, { reference, source: { kind: "home", improvementId: context.improvementId } }],
    };
  },
};

export const STANDARD_EFFECT_HANDLERS: readonly RegisteredEffectHandler[] = [
  recruitDiscount,
  healDiscount,
  fighterCapacity,
  fasterRecovery,
  missionIntel,
  lootBonus,
  equipmentGrant,
  statBonus,
  grantAbility,
];
