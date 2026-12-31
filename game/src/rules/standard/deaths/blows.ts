import { findBattleFighter } from "../../../domain/battle/battleState";
import type { WayToDie } from "../../../domain/rules/deaths";
import { allOf, lossesIn } from "./lastDeeds";

/** Whoever felled so many was good at it. */
const MANY = 2;
/** Whoever missed so many times, and hit nobody, wasn't. */
const MANY_MISSES = 3;
/** Whoever took this share of their killer's wounds had the better of them. */
const NEARLY_ALL = 0.5;

/** After felling several of them. */
export const felledMany: WayToDie = {
  kind: "felled-many",
  names: ["count"],
  told: ({ battle, fighter }) => {
    const count = battle.takedowns[fighter.id] ?? 0;
    return count >= MANY ? { count } : null;
  },
};

/** To somebody they had nearly felled themselves. */
export const wasWinning: WayToDie = {
  kind: "was-winning",
  names: ["foe"],
  told: (fall) => {
    const { fighter, by } = fall;
    if (!by) return null;
    const dealt = lossesIn(fall).filter((loss) => loss.by === fighter.id && loss.fighterId === by.id).reduce((sum, { wounds }) => sum + wounds, 0);
    return dealt >= by.wounds * NEARLY_ALL ? { foe: by.name } : null;
  },
};

/** After missing again and again. */
export const missedAll: WayToDie = {
  kind: "missed-all",
  names: ["count", "foe"],
  told: (fall) => {
    const { fighter, by } = fall;
    const own = allOf(fall, "strikeRolled").filter(({ event }) => event.attackerId === fighter.id);
    return by && own.length >= MANY_MISSES && own.every(({ event }) => event.hits === 0) ? { count: own.length, foe: by.name } : null;
  },
};

/** By one blow, with nothing wrong with them before. */
export const oneBlow: WayToDie = {
  kind: "one-blow",
  names: ["foe"],
  told: (fall) => {
    const { fighter, by } = fall;
    const last = lossesIn(fall).findLast(({ fighterId }) => fighterId === fighter.id);
    const before = last && findBattleFighter(last.happening.before.battle, fighter.id)?.woundsLeft;
    return by && before === fighter.wounds ? { foe: by.name } : null;
  },
};

/** After they had been hurt, and had gone on fighting. */
export const onlyAScratch: WayToDie = {
  kind: "only-a-scratch",
  names: ["foe"],
  told: (fall) => {
    const { fighter, by } = fall;
    const hurt = lossesIn(fall).find(({ fighterId }) => fighterId === fighter.id)?.happening;
    const wentOn = hurt && fall.past.slice(fall.past.indexOf(hurt)).some(({ event }) => event.type === "strikeRolled" && event.attackerId === fighter.id);
    return by && wentOn ? { foe: by.name } : null;
  },
};

/** By somebody: true of every death in a fight that no other way tells better. */
export const byAFoe: WayToDie = {
  kind: "by-a-foe",
  names: ["foe"],
  told: ({ by }) => by && { foe: by.name },
};

/** By nobody that anybody could name. */
export const byNobody: WayToDie = { kind: "by-nobody", names: [], told: () => ({}) };
