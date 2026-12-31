import type { LoggedBattle } from "../../../domain/battle/battleLine";
import type { TacticalSessionEvent } from "../../../domain/battle/tacticalEvents";
import type { BattleLogs } from "../../../domain/ports/battleLogs";
import type { Clock } from "../../../domain/ports/clock";
import type { EventBus } from "../../../domain/ports/eventBus";
import type { TacticalSession } from "../tactics/tacticalSession";

/** A battle as whoever writes it down follows it. */
export interface RecordedBattle {
  readonly session: Pick<TacticalSession, "steps">;
  readonly bus: EventBus<TacticalSessionEvent>;
}

/** Writes a battle down from its opening on: each step as it comes, and whatever is asked for in vain. Returns what ends it, once the battle is left. */
export function recordBattle({ session, bus }: RecordedBattle, about: Omit<LoggedBattle, "startedAt">, logs: BattleLogs, clock: Clock): () => void {
  const startedAt = clock.now();
  const log = logs.begin(startedAt);
  const at = () => clock.now() - startedAt;
  let written = 0;
  const writeSteps = () => {
    const steps = session.steps.slice(written);
    written += steps.length;
    for (const step of steps) log.write({ at: at(), step });
  };
  log.write({ battle: { startedAt, ...about } });
  writeSteps();
  const stop = bus.subscribe((event) => (event.type === "tacticalRefused" ? log.write({ at: at(), refused: event.refusal }) : writeSteps()));
  return () => {
    stop();
    log.close();
  };
}
