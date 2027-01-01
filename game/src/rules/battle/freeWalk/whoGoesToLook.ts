import type { Hearers } from "../../../domain/battle/hearers";
import { unawareOf } from "../../../domain/battle/hearers";
import type { Noise } from "../../../domain/battle/ports/guardDuty";
import type { TacticalState } from "../../../domain/battle/tacticalState";

/**
 * Who goes to see what has been heard: after a blow the nearest group alone, and nobody else while one is on its way, as somebody has gone to
 * see already; so a fight draws them a few at a time. At a call for help everybody comes. Whoever keeps something stays by it all the same.
 */
export function whoGoesToLook(state: TacticalState, hearers: readonly Hearers[], noise: Noise): readonly Hearers[] {
  const free = hearers.filter(({ stay }) => !stay);
  if (noise === "call") return free;
  const isOnTheWay = ({ who }: Hearers) => state.alarms?.some((alarm) => who.some(({ id }) => alarm.who.includes(id))) ?? false;
  if (state.alarms?.some(({ who }) => unawareOf(state, who).length > 0)) return free.filter(isOnTheWay);
  return free.slice(0, 1);
}
