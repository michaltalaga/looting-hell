import { describe, expect, it } from "vitest";
import { recordBattle } from "../../../../src/application/battle/log/recordBattle";
import type { BattleLine, LoggedBattle } from "../../../../src/domain/battle/battleLine";
import type { BattleLogs } from "../../../../src/domain/ports/battleLogs";
import { battleAfter } from "../../../../src/domain/battle/applyTacticalEvent";
import { begin, openedBattle, playOn, unbeatableBand } from "../../support/playedBattle";

const ABOUT: Omit<LoggedBattle, "startedAt"> = { release: "v0.1.2", gameId: "g1", number: 3, mission: "A mission", sideId: "south", movement: "free", byAdmin: false, window: { width: 1366, height: 633 } };
const STARTED = 5_000;

/** A battle that is written down from its opening on, by a clock that the test moves. */
function recorded() {
  const lines: BattleLine[] = [];
  const written = { began: 0, closed: false };
  const logs: BattleLogs = {
    begin(at) {
      written.began = at;
      return { write: (line) => lines.push(line), close: () => (written.closed = true) };
    },
  };
  let now = STARTED;
  const battle = openedBattle({ roster: unbeatableBand() });
  const leave = recordBattle(battle.recorded, ABOUT, logs, { now: () => now });
  const steps = () => lines.flatMap((line) => ("step" in line ? [line.step] : []));
  return { ...battle, lines, steps, written, leave, pass: (ms: number) => (now += ms) };
}

describe("writing a battle down", () => {
  it("begins with which battle it is and how everybody stands", () => {
    const { lines, written, battle } = recorded();
    expect(written.began).toBe(STARTED);
    expect(lines).toHaveLength(2);
    expect(lines[0]).toEqual({ battle: { startedAt: STARTED, ...ABOUT } });
    expect(lines[1]).toMatchObject({ at: 0, step: { number: 1, events: [{ type: "battleOpened", battle: { battle: { fighters: battle.state.battle.fighters.map(({ id }) => ({ id })) } } }] } });
  });

  it("holds every step once, so that the battle can be told again to its end", () => {
    const { battle, recorded: { session }, steps } = recorded();
    playOn(battle);
    expect(battle.state.phase).toBe("over");
    expect(steps()).toEqual(session.steps);
    expect(battleAfter(steps(), steps().length).battle.winner).toBe(battle.state.battle.winner);
  });

  it("says when each thing came by the player's own clock, also what they asked for in vain", () => {
    const { battle, lines, pass } = recorded();
    begin(battle);
    const before = lines.length;
    pass(1_234);
    battle.handle({ type: "chooseFighter", fighterId: "nobody" });
    expect(lines.slice(before)).toMatchObject([{ at: 1_234, refused: { code: "unknownFighter" } }]);
  });

  it("ends as the battle is left", () => {
    const { battle, lines, leave, written } = recorded();
    leave();
    const before = lines.length;
    begin(battle);
    expect(lines).toHaveLength(before);
    expect(written.closed).toBe(true);
  });
});
