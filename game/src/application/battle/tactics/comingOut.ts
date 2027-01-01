import { applyTacticalEvents } from "../../../domain/battle/applyTacticalEvent";
import type { BattleFighter, BattleFighterId } from "../../../domain/battle/battleState";
import { findBattleFighter, replaceBattleFighter } from "../../../domain/battle/battleState";
import { nextToComeOut } from "../../../domain/battle/comingOut";
import { wayOutOf } from "../../../domain/battle/wayOutOfDoor";
import type { TacticalFact } from "../../../domain/battle/tacticalEvents";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import type { TacticalContext } from "./tacticalCommands";
import type { TacticalStep } from "./turns";

/**
 * Blows at what stands in a side's way bring those behind it out of the small door in it, one at a time: the next at a blow, or, where
 * there is a fight by then, as each round of it begins. The door flies open, and whoever stands right before it is sent back.
 */
export function comingOut(state: TacticalState, just: readonly TacticalFact[], { space, playback }: Pick<TacticalContext, "space" | "playback">): TacticalStep | null {
  const has = (happened: TacticalFact["type"]) => just.some(({ type }) => type === happened);
  const isTime = state.phase === "fighting" ? has("roundStarted") : has("battered");
  const next = state.phase !== "over" && isTime ? nextToComeOut(state.battle) : null;
  const doorway = state.battle.barrier?.doorway;
  const way = next && doorway ? wayOutOf(doorway, state.battle, space) : null;
  if (!next || !way) return null;
  const { who: { id: fighterId } } = next;
  const events: readonly TacticalFact[] = [
    { type: "cameOut", fighterId, from: way.from, at: way.at },
    ...[...way.sentBack].map(([id, to]): TacticalFact => ({ type: "knockedBack", fighterId: id, by: fighterId, to })),
  ];
  const out = applyTacticalEvents(state, events);
  // All of them are still on their way there.
  const setsOut = (so: TacticalState, id: BattleFighterId, going: (to: BattleFighter) => Partial<BattleFighter>): TacticalState => {
    const there = findBattleFighter(so.battle, id);
    return there ? { ...so, battle: replaceBattleFighter(so.battle, { ...there, route: [there.at], ...going(there) }) } : so;
  };
  const reeling = [...way.sentBack.keys()].reduce((so, id) => setsOut(so, id, ({ at }) => ({ at: findBattleFighter(state.battle, id)?.at ?? at, activity: "reeling", blow: null })), out);
  return { state: setsOut(reeling, fighterId, () => ({ at: way.from, activity: playback.gait() })), events };
}
