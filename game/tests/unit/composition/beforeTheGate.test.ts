import { describe, expect, it } from "vitest";
import { BandCommander } from "../../../src/application/battle/tactics/commander/bandCommander";
import { playOut } from "../../../src/application/battle/tactics/playOut";
import { createCampaign } from "../../../src/application/newCampaign";
import { encounterOf, previewMuster } from "../../../src/application/queries";
import { openTactics } from "../../../src/composition/openTactics";
import { metresBetween } from "../../../src/domain/battle/point";
import type { MissionObjective } from "../../../src/domain/model/mission";
import { guardCount } from "../../../src/domain/model/mission";
import type { CampLook } from "../../../src/presentation/camp/road/campLook";
import type { Scenery } from "../../../src/presentation/camp/road/gathering";
import { placeMatrix } from "../../../src/presentation/camp/road/thing";
import { spotIn } from "../../../src/presentation/space/matrix";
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
/** The least room between two guards at the start, in metres: a shout or a blow reaches the one, not all of them. */
const WELL_APART = 8;
const ctx = context();
const GATE = OPENING.objective as Extract<MissionObjective, { type: "break" }>;
const DOOR = GATE.door!;
const LEAVES = [GATE.propId, DOOR.in];

function open(seed: number) {
  const campaign = createCampaign(ctx, "mad-megs-mob", GATE_FIRST);
  return openTactics({ theme: LOOTING_HELL, roster: previewMuster(ctx, campaign).roster, encounter: encounterOf(ctx, OPENING), random: new SeededRandom(seed), pace: () => PACES.at(-1)! });
}

const fields = SEEDS.map(open);
const guardsIn = ({ session, rivalId }: ReturnType<typeof open>) => session.state.battle.fighters.filter(({ sideId }) => sideId === rivalId);

describe("the fight before the gate of Hell", () => {
  it("has all its guards there, the porter among them, and more behind the gate than before it", () => {
    for (const field of fields) {
      const { battle } = field.session.state;
      const guards = guardsIn(field);
      const behind = battle.barrier!.behind!;
      expect(behind.length).toBeGreaterThanOrEqual(guards.length);
      expect(guards.length + behind.length).toBe(guardCount(OPENING.guards));
      expect(new Set([...guards, ...behind.map(({ who }) => who)].map(({ id }) => id)).size).toBe(guards.length + behind.length);
      expect(guards.map(({ recruitId }) => recruitId)).toContain("horned-warden");
      expect(battle.fighters.length - guards.length).toBe(LOOTING_HELL.warbandTypes[0]!.startingRoster.length);
    }
  });

  it("has those few guards well apart, so that one noise doesn't bring them all at once", () => {
    for (const field of fields) {
      const guards = guardsIn(field);
      for (const one of guards) for (const other of guards) if (one !== other) expect(metresBetween(one.at, other.at)).toBeGreaterThan(WELL_APART);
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
      expect(board.pieces.filter(({ propId }) => LEAVES.some((leaf) => leaf === propId))).toHaveLength(2);
      // The small door is within one of them, so that whoever comes out does so where there is an opening.
      const { at, width } = barrier!.doorway!;
      expect(barrier!.grounds.some((leaf) => Math.abs(at.x - leaf.at.x) + width / 2 < leaf.width / 2 && at.z === leaf.at.z)).toBe(true);
    }
  });

  it("leaves that very gate in the camp, both leaves of it and the small door, as large as they were", () => {
    const { board } = fields[0]!.session.state.battle;
    const isOfTheGate = (model: string | undefined) => [...LEAVES, DOOR.propId].some((propId) => model === `props/${propId}`);
    const inCamp = ROADSIDE.filter(({ model }) => isOfTheGate(model));
    const stoodThere = board.pieces.map(({ propId }) => `props/${propId}`).filter(isOfTheGate);
    expect(inCamp).toHaveLength(stoodThere.length);
    expect(inCamp.map(({ model }) => model)).toEqual(expect.arrayContaining(stoodThere));
    for (const part of inCamp) expect("scale" in part).toBe(false);
  });

  it("has them lean there side by side as they hung, with the small door in its half and the missions nailed to the one nearer the entrance", () => {
    const { board } = fields[0]!.session.state.battle;
    const leaning = (propId: string) => (ROADSIDE as CampLook["roadside"]).find((thing): thing is Scenery => "model" in thing && thing.model === `props/${propId}`)!;
    const hung = (propId: string) => board.pieces.find((piece) => piece.propId === propId)!;
    const [withDoor, door, other] = [leaning(DOOR.in), leaning(DOOR.propId), leaning(GATE.propId)];
    expect([door.turn, door.leans]).toEqual([withDoor.turn, withDoor.leans]);
    // Whoever looks at it, in the battle as in the camp, has the same side of the leaf before them.
    const inItsHalf = spotIn({ x: hung(DOOR.in).at.x - hung(DOOR.propId).at.x, y: 0, z: 0 }, placeMatrix({ ...withDoor, height: 0 }));
    expect(Math.hypot(inItsHalf.x - door.x, inItsHalf.z - door.z)).toBeLessThan(0.01);
    expect(Math.sign(other.x - withDoor.x)).toBe(Math.sign(hung(GATE.propId).at.x - hung(DOOR.in).at.x));
    expect(Math.abs(Math.cos(((other.turn - withDoor.turn) * Math.PI) / 180) + 1)).toBeLessThan(0.05);
    expect([withDoor, other].map(({ x }) => x < 0)).toEqual([true, true]);
    expect([withDoor.planks, Math.abs(other.x) < Math.abs(withDoor.x) && other.planks !== undefined]).toEqual([undefined, true]);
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
    const told = session.course.map(({ type }) => type);
    expect(told.filter((type) => type === "brokenDown" || type === "battleWon")).toEqual(["brokenDown", "battleWon"]);
    expect(told.at(-1)).toBe("battleWon");
    expect(told).toContain("cameOut");
    expect(report(session.state, session.course).loot.flatMap(({ items }) => items)).toEqual([]);
  }, 60_000);
});
