import type { BattleLine } from "../battle/battleLine";

/** Where one battle is written down as it is fought. */
export interface BattleLog {
  write(line: BattleLine): void;
  /** The battle has been left: no more lines come. */
  close(): void;
}

/** Keeps a log of every battle, to learn from afterwards how the game is really played. Nothing in the game waits for it or hears of its troubles. */
export interface BattleLogs {
  /** `startedAt`: in milliseconds since 1970. */
  begin(startedAt: number): BattleLog;
}
