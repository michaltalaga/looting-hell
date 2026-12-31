import type { BattleFighterId } from "../../domain/battle/battleState";
import { findBattleFighter } from "../../domain/battle/battleState";
import { retold } from "../../domain/battle/retold";
import type { TacticalFact } from "../../domain/battle/tacticalEvents";
import type { TacticalState } from "../../domain/battle/tacticalState";
import type { BattleCourse } from "../../domain/contracts/battleReport";

/** What a fighter did in battle, or several together, in numbers. */
export interface Deeds {
  /** Attacks rolled: a strike is as many as its weapon has. */
  readonly attacks: number;
  readonly hits: number;
  readonly criticals: number;
  /** Wounds taken off enemies: a blow harder than its victim could bear counts only for what they had left. */
  readonly damage: number;
  /** Enemies felled. */
  readonly felled: number;
  /** Wounds taken. */
  readonly suffered: number;
  /** Steps walked. */
  readonly walked: number;
}

export const NO_DEEDS: Deeds = { attacks: 0, hits: 0, criticals: 0, damage: 0, felled: 0, suffered: 0, walked: 0 };

/** All that these did, taken together. */
export function together(all: readonly Deeds[]): Deeds {
  return all.reduce(
    (sum, { attacks, hits, criticals, damage, felled, suffered, walked }) => ({
      attacks: sum.attacks + attacks,
      hits: sum.hits + hits,
      criticals: sum.criticals + criticals,
      damage: sum.damage + damage,
      felled: sum.felled + felled,
      suffered: sum.suffered + suffered,
      walked: sum.walked + walked,
    }),
    NO_DEEDS,
  );
}

/** What each fighter of the campaign's side did in a battle, by their id. */
export function deedsIn({ sideId, events }: BattleCourse): ReadonlyMap<BattleFighterId, Deeds> {
  const deeds = new Map<BattleFighterId, Deeds>();
  for (const { event, before } of retold(events)) {
    const own = doneIn(event, before).filter(([id]) => findBattleFighter(before.battle, id)?.sideId === sideId);
    for (const [id, done] of own) deeds.set(id, together([deeds.get(id) ?? NO_DEEDS, { ...NO_DEEDS, ...done }]));
  }
  return deeds;
}

/** One of those a battle was fought against. */
export interface Enemy {
  readonly name: string;
  readonly fell: boolean;
  /** The name of whoever felled them; null for one still standing, or whom no blow felled. */
  readonly felledBy: string | null;
}

/** Who fell to whom: the enemies, and by the ids of the campaign's own fighters who fell, the names of those who felled them. */
export interface Falls {
  readonly enemies: readonly Enemy[];
  readonly felledBy: ReadonlyMap<BattleFighterId, string>;
}

export function fallsIn({ sideId, events }: BattleCourse): Falls {
  const all = events.find((event) => event.type === "battleOpened")?.battle.battle.fighters ?? [];
  const nameOf = (id: BattleFighterId | null) => all.find((fighter) => fighter.id === id)?.name ?? null;
  const fallen = new Map(events.flatMap((event) => (event.type === "fighterDown" ? [[event.fighterId, nameOf(event.by)] as const] : [])));
  return {
    enemies: all.filter((fighter) => fighter.sideId !== sideId).map(({ id, name }) => ({ name, fell: fallen.has(id), felledBy: fallen.get(id) ?? null })),
    felledBy: new Map([...fallen].flatMap(([id, by]) => (by !== null && all.some((fighter) => fighter.id === id && fighter.sideId === sideId) ? [[id, by] as const] : []))),
  };
}

/** Who did what as something happened, the battle being as it was just before. */
function doneIn(event: TacticalFact, { battle }: TacticalState): readonly (readonly [BattleFighterId, Partial<Deeds>])[] {
  switch (event.type) {
    case "walked":
      return [[event.fighterId, { walked: event.steps }]];
    case "stoppedShort":
      return event.stops.map(({ fighterId, steps }) => [fighterId, { walked: -steps }] as const);
    case "strikeRolled":
      return [[event.attackerId, { attacks: event.attacks, hits: event.hits, criticals: event.criticals }]];
    case "struck": {
      const wounds = Math.min(event.wounds, findBattleFighter(battle, event.defenderId)?.woundsLeft ?? 0);
      return [[event.attackerId, { damage: wounds }], [event.defenderId, { suffered: wounds }]];
    }
    case "hurt": {
      const [hurt, by] = [event.fighterId, event.by].map((id) => findBattleFighter(battle, id));
      const wounds = Math.min(event.wounds, hurt?.woundsLeft ?? 0);
      // Whoever sends an enemy into a friend does no damage by what that costs the friend.
      return [...(hurt?.sideId === by?.sideId ? [] : [[event.by, { damage: wounds }] as const]), [event.fighterId, { suffered: wounds }]];
    }
    case "fighterDown":
      return event.by === null ? [] : [[event.by, { felled: 1 }]];
    default:
      return [];
  }
}
