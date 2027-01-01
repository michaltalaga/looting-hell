import { describe, expect, it } from "vitest";
import { BandCommander } from "../../../src/application/battle/tactics/commander/bandCommander";
import { playOut } from "../../../src/application/battle/tactics/playOut";
import { createCampaign } from "../../../src/application/newCampaign";
import { encounterOf, previewMuster } from "../../../src/application/queries";
import { openTactics } from "../../../src/composition/openTactics";
import { guardCount } from "../../../src/domain/model/mission";
import { SeededRandom } from "../../../src/infrastructure/random/seededRandom";
import { PACES } from "../../../src/rules/battle/tactics/paces";
import { GATE_FIRST } from "../../../src/rules/starts/bandStarts";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { ROADSIDE } from "../../../src/themes/lootingHell/camp";
import { context } from "../support/fixtures";

const OPENING = LOOTING_HELL.opening!;
const SEEDS = Array.from({ length: 12 }, (_, seed) => seed);
/** Enough of these for the game's three ways to set the guards out to come up. */
const PLAYED = [1, 2, 3];
/** Seconds that a band stands about where it came in, for guards on their rounds to come as near as they ever do. */
const STANDS_ABOUT = 60;
const ctx = context();

function open(seed: number) {
  const campaign = createCampaign(ctx, "mad-megs-mob", GATE_FIRST);
  return openTactics({ theme: LOOTING_HELL, roster: previewMuster(ctx, campaign).roster, encounter: encounterOf(ctx, OPENING), random: new SeededRandom(seed), pace: () => PACES.at(-1)! });
}

const fields = SEEDS.map(open);
const guardsIn = ({ session, rivalId }: ReturnType<typeof open>) => session.state.battle.fighters.filter(({ sideId }) => sideId === rivalId);

describe("the fight before the gate of Hell", () => {
  it("has all its guards there, the porter among them", () => {
    for (const field of fields) {
      const { battle } = field.session.state;
      const guards = guardsIn(field);
      expect(guards).toHaveLength(guardCount(OPENING.guards));
      expect(guards.map(({ recruitId }) => recruitId)).toContain("horned-warden");
      expect(battle.fighters.length - guards.length).toBe(LOOTING_HELL.warbandTypes[0]!.startingRoster.length);
    }
  });

  it("has the gate shut across its mouth, both leaves of it, with the band's way ending there", () => {
    for (const { session } of fields) {
      const { barrier, board } = session.state.battle;
      expect(barrier).toMatchObject({ holdsStill: barrier!.holds });
      const [left, right] = barrier!.grounds.toSorted((one, other) => one.at.x - other.at.x);
      expect(barrier!.grounds).toHaveLength(2);
      // Edge to edge, in one line.
      expect(left!.at.x + left!.width / 2).toBeCloseTo(right!.at.x - right!.width / 2);
      expect(left!.at.z).toBe(right!.at.z);
      expect(board.pieces.filter(({ propId }) => propId === barrier!.propId)).toHaveLength(2);
    }
  });

  it("leaves that very gate in the camp, both leaves of it and as large as they were", () => {
    const { barrier } = fields[0]!.session.state.battle;
    const leaves = ROADSIDE.filter(({ model }) => model === `props/${barrier!.propId}`);
    expect(leaves).toHaveLength(barrier!.grounds.length);
    for (const leaf of leaves) expect("scale" in leaf).toBe(false);
  });

  it("has them look to the gate, with their backs to whoever comes", () => {
    for (const field of fields) expect(guardsIn(field).filter(({ facing }) => facing.z <= 0)).toEqual([]);
  });

  it("has them set out otherwise from one game to the next, some of them on their rounds", () => {
    const porters = fields.map((field) => JSON.stringify(guardsIn(field).find(({ recruitId }) => recruitId === "horned-warden")!.at));
    expect(new Set(porters).size).toBeGreaterThan(1);
    expect(fields.some(({ session }) => session.state.patrols!.some(({ stops }) => stops.length > 1))).toBe(true);
  });

  it("begins with nobody aware of the band, however long it stands where it came in", () => {
    for (const { session } of fields) {
      session.advance(STANDS_ABOUT);
      expect(session.state.phase).toBe("walking");
    }
  });

  it("leaves nothing there to be carried off", () => {
    expect(fields.map(({ session }) => session.state.battle.plunder)).toEqual(fields.map(() => undefined));
  });

  it("has a way to the gate's mouth, whatever lies about", () => {
    for (const { session, space } of fields) {
      const reached = space.joinedTo([space.cellAt(session.state.battle.fighters[0]!.at)!], () => true);
      expect(reached.some((cell) => Math.hypot(cell.x - 18, cell.z - 39) < 1)).toBe(true);
    }
  });

  it.each(PLAYED)("is fought to its end, which is the gate's (%i)", (seed) => {
    const { session, sideId, rivalId, rivalPlayer, report } = open(seed);
    playOut(session, { sideId, commander: new BandCommander() }, { sideId: rivalId, commander: rivalPlayer });
    expect(session.state.phase).toBe("over");
    expect(session.state.retreated).toBeNull();
    expect(session.state.battle.winner).toBe(sideId);
    expect(session.state.battle.barrier!.holdsStill).toBe(0);
    expect(session.course.slice(-2).map(({ type }) => type)).toEqual(["brokenDown", "battleWon"]);
    expect(report(session.state, session.course).loot.flatMap(({ items }) => items)).toEqual([]);
  }, 60_000);
});
