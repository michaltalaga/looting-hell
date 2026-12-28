import { describe, expect, it } from "vitest";
import type { BattleFighter } from "../../../../src/domain/battle/battleState";
import type { TacticalKnowledge } from "../../../../src/domain/battle/ports/tacticalRules";
import type { TurnOrder } from "../../../../src/domain/battle/ports/turnOrder";
import type { TacticalState } from "../../../../src/domain/battle/tacticalState";
import { isInFight } from "../../../../src/domain/battle/tacticalState";
import { TacticalAi } from "../../../../src/rules/battle/tactics/tacticalAi";
import { boardOf } from "../../support/battleFixtures";
import { battleOnFoot } from "../../support/battleOnFoot";

const FIELD = boardOf({ width: 24, depth: 36 });

/** A fight by the game's rules, but for these, that the computer plays for both sides until something is so. */
function foughtBy(rules: Partial<TacticalKnowledge>, places: Parameters<typeof battleOnFoot>[0], until: (state: TacticalState) => boolean) {
  const { session, heard, ...battle } = battleOnFoot(places, { board: FIELD }, { phase: "fighting" }, rules);
  const computer = new TacticalAi();
  const isOver = battle.until(() => until(session.state), () => {
    if (session.busy || session.state.phase !== "fighting") return;
    const command = computer.decide(session.state, session.state.sideToAct, session.context);
    if (command) session.dispatch(command);
  });
  return { session, heard, isOver };
}

/** All of a side act, one after the other, before anybody of the next does. */
const WHOLE_SIDES: TurnOrder = {
  opener: () => "south",
  after: (state, fighterId) => {
    const other = state.sideToAct === "south" ? "north" : "south";
    const ready = state.battle.fighters.filter((fighter) => fighter.id !== fighterId && WHOLE_SIDES.isYetToAct(state, fighter));
    const next = [state.sideToAct, other].find((sideId) => ready.some((fighter) => fighter.sideId === sideId));
    return next === undefined ? { sideId: state.opener, opensRound: true } : { sideId: next, opensRound: false };
  },
  isYetToAct: (state, fighter: BattleFighter) => isInFight(state, fighter) && !state.spent.includes(fighter.id),
  goesAlongside: () => false,
};

describe("a battle by other rules than the game's", () => {
  it("goes by another order of turns", () => {
    const places = { a: { x: 8, z: 2 }, b: { x: 14, z: 2 }, x1: { x: 8, z: 34 }, x2: { x: 14, z: 34 } };
    const { heard, isOver } = foughtBy({ turns: WHOLE_SIDES }, places, ({ round }) => round > 2);
    expect(isOver).toBe(true);
    const sides = heard.flatMap((event) => (event.type === "activated" ? [event.fighterId.startsWith("x") ? "north" : "south"] : []));
    expect(sides.slice(0, 8)).toEqual(["south", "south", "north", "north", "south", "south", "north", "north"]);
    expect(heard.some(({ type }) => type === "tacticalRefused")).toBe(false);
  });
});
