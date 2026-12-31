import { recordBattle } from "../../../src/application/battle/log/recordBattle";
import type { LoggedBattle } from "../../../src/domain/battle/battleLine";
import type { TacticalBattle } from "../../../src/application/battle/tactics/tacticalBattle";
import type { TacticsHost } from "../../../src/composition/composeTactics";
import { FRAME, openedBattle } from "./playedBattle";

/** When every battle logged here began. */
export const BEGAN = Date.UTC(2026, 11, 31, 15, 45);

/** A battle's log as the site keeps it, once this has been done in it: a player's who needs no time to think. */
export function loggedBattle(play: (battle: TacticalBattle) => void, about: Partial<LoggedBattle> = {}, { host = {}, seed = 6 }: { readonly host?: Partial<TacticsHost>; readonly seed?: number } = {}): string {
  const opened = openedBattle(host, seed);
  const { battle } = opened;
  let log = "";
  const passed = () => battle.state.battle.clock * 1000;
  const stop = recordBattle(
    opened.recorded,
    { release: "v0.1.2", gameId: "g1", number: 1, mission: "A mission", sideId: battle.sideId, movement: "free", byAdmin: false, window: { width: 1366, height: 633 }, ...about },
    { begin: () => ({ write: (line) => (log += `${JSON.stringify(line)}\n`), close: () => {} }) },
    { now: () => BEGAN + passed() },
  );
  play(battle);
  battle.frame(FRAME);
  stop();
  opened.stop();
  return log;
}
