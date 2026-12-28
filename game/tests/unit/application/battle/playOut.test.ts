import { describe, expect, it } from "vitest";
import { BandCommander } from "../../../../src/application/battle/tactics/commander/bandCommander";
import { playOut } from "../../../../src/application/battle/tactics/playOut";
import { TacticalSession } from "../../../../src/application/battle/tactics/tacticalSession";
import type { TacticalController } from "../../../../src/domain/battle/ports/tacticalController";
import type { TacticalSessionEvent } from "../../../../src/domain/battle/tacticalEvents";
import type { TacticalState } from "../../../../src/domain/battle/tacticalState";
import { SimpleEventBus } from "../../../../src/infrastructure/events/simpleEventBus";
import { SeededRandom } from "../../../../src/infrastructure/random/seededRandom";
import { TacticalAi } from "../../../../src/rules/battle/tactics/tacticalAi";
import { boardOf, fighterOf, battleOf, tacticalContext, tacticalOf, weaponOf } from "../../support/battleFixtures";

const board = boardOf();
const SWORD = weaponOf("sword", 1, 2, 4, 1, 2);
const NOBODY: TacticalController = { decide: () => null };

function battle(more: Partial<TacticalState> = {}): TacticalSession {
  const random = new SeededRandom(7);
  const hardy = { wounds: 10, woundsLeft: 10 };
  const fighters = [fighterOf("a", "south", { at: { x: 9, z: 3 }, ...hardy }), fighterOf("b", "south", { at: { x: 11, z: 3 }, ...hardy }), fighterOf("x", "north", { at: { x: 10, z: 16 }, ...hardy })];
  const placed = fighters.map((fighter) => ({ ...fighter, at: tacticalContext(random, board).space.cellAt(fighter.at) ?? fighter.at }));
  const arms = Object.fromEntries(placed.map(({ id }) => [id, [SWORD]]));
  return new TacticalSession({ ...tacticalContext(random, board), random }, new SimpleEventBus<TacticalSessionEvent>(), tacticalOf(placed, { battle: battleOf(placed, { board }), arms, watches: [["x"]], ...more }));
}

describe("a battle played out with nobody looking on", () => {
  it("goes on from walking about freely through the fight until one side has won", () => {
    const session = battle({ phase: "walking", round: 0, unaware: ["x"] });
    playOut(session, { sideId: "south", commander: new BandCommander() }, { sideId: "north", commander: new TacticalAi() });
    expect(session.state).toMatchObject({ phase: "over", retreated: null });
    expect(session.state.round).toBeGreaterThan(0);
    expect(session.state.battle.winner).not.toBeNull();
  });

  it("ends with the band leaving the field where nobody ever does anything", () => {
    const session = battle();
    playOut(session, { sideId: "south", commander: NOBODY }, { sideId: "north", commander: NOBODY });
    expect(session.state).toMatchObject({ phase: "over", retreated: "south" });
  });
});
