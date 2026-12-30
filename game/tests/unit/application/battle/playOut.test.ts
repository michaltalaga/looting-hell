import { describe, expect, it } from "vitest";
import { BandCommander } from "../../../../src/application/battle/tactics/commander/bandCommander";
import { playOut } from "../../../../src/application/battle/tactics/playOut";
import { TacticalSession } from "../../../../src/application/battle/tactics/tacticalSession";
import { findsHome } from "../../../../src/domain/battle/plunder";
import type { Point } from "../../../../src/domain/battle/point";
import type { TacticalController } from "../../../../src/domain/battle/ports/tacticalController";
import type { TacticalSessionEvent } from "../../../../src/domain/battle/tacticalEvents";
import type { TacticalState } from "../../../../src/domain/battle/tacticalState";
import { SimpleEventBus } from "../../../../src/infrastructure/events/simpleEventBus";
import { SeededRandom } from "../../../../src/infrastructure/random/seededRandom";
import { TacticalAi } from "../../../../src/rules/battle/tactics/tacticalAi";
import { boardOf, fighterOf, battleOf, tacticalContext, tacticalOf, weaponOf } from "../../support/battleFixtures";

const board = boardOf();
const SWORD = weaponOf("sword", { damage: [1, 2] });
const NOBODY: TacticalController = { decide: () => null };
/** Has everybody take their turn, and do nothing with it. */
const IDLER: TacticalController = {
  decide: ({ activation, battle, spent }, sideId) => {
    const next = activation ? undefined : battle.fighters.find(({ id, sideId: side }) => side === sideId && !spent.includes(id));
    return next ? { type: "activate", sideId, fighterId: next.id } : null;
  },
};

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

  it("comes to no blows where whoever keeps watch lets the band by for its permit, and is won all the same", () => {
    const session = battle({ phase: "walking", round: 0, unaware: ["x"], permit: { asking: ["x"], letBy: [], shown: null } });
    playOut(session, { sideId: "south", commander: new BandCommander() }, { sideId: "north", commander: new TacticalAi() });
    expect(session.state).toMatchObject({ phase: "over", retreated: null, round: 0, battle: { winner: "south" }, permit: { letBy: ["x"] } });
    expect(session.state.battle.fighters.every(({ wounds, woundsLeft }) => woundsLeft === wounds)).toBe(true);
  });

  it("brings home what lay about, once the field is the band's", () => {
    const session = battle({ phase: "walking", round: 0, unaware: ["x"] });
    const { state } = session;
    const at = session.context.space.cellAt({ x: 5, z: 10 }) as Point;
    session["current"] = { ...state, battle: { ...state.battle, fighters: state.battle.fighters.map((one) => (one.sideId === "north" ? { ...one, woundsLeft: 1 } : one)), plunder: { sideId: "south", wayOut: [], finds: [{ id: "p", lootId: "painting", amount: 1, name: "the painting", propId: "painting", bulk: "hands", worth: 120, at, carrierId: null }] } } };
    playOut(session, { sideId: "south", commander: new BandCommander() }, { sideId: "north", commander: new TacticalAi() });
    expect(session.state.battle.winner).toBe("south");
    expect(findsHome(session.state.battle).map(({ id }) => id)).toEqual(["p"]);
  });

  it.each([
    ["ever gives an order", NOBODY],
    ["does anything with their turns, round after round", IDLER],
  ])("ends with the band leaving the field where nobody %s", (_what, commander) => {
    const session = battle();
    playOut(session, { sideId: "south", commander }, { sideId: "north", commander });
    expect(session.state).toMatchObject({ phase: "over", retreated: "south" });
  });
});
