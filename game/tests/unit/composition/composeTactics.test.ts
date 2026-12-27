import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { TacticalViewModel } from "../../../src/application/battle/tactics/tacticalModel";
import { encounterOf, previewMuster } from "../../../src/application/queries";
import { composeTactics } from "../../../src/composition/composeTactics";
import { TRIAL_FIGURES } from "../../../src/composition/trialFigures";
import { covers } from "../../../src/domain/battle/footprint";
import type { Pace } from "../../../src/domain/battle/pace";
import type { BattleEncounter } from "../../../src/domain/contracts/battleEncounter";
import type { BattleReport } from "../../../src/domain/contracts/battleReport";
import type { MissionDefinition } from "../../../src/domain/model/mission";
import { SeededRandom } from "../../../src/infrastructure/random/seededRandom";
import { PACES } from "../../../src/rules/battle/tactics/paces";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { context, mustered } from "../support/fixtures";

const PUBLIC = join(import.meta.dirname, "../../../public");
const PLAYER = "south";
const ENEMY = "north";
const FRAME = 0.1;
/** Enough rolls of the dice to meet each battlefield a mission names. */
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];
const ctx = context();
const roster = previewMuster(ctx, mustered(ctx)).roster;

function open(encounter: BattleEncounter | undefined, seed = 1) {
  const shown: TacticalViewModel[] = [];
  const reports: BattleReport[] = [];
  const { battle } = composeTactics({ roster, ...(encounter ? { encounter } : {}), view: { show: (model) => shown.push(model) }, random: new SeededRandom(seed), finish: (report) => reports.push(report) });
  battle.start();
  return { battle, last: () => shown.at(-1) as TacticalViewModel, reports };
}

const enemiesOf = ({ battle }: ReturnType<typeof open>) => battle.state.battle.fighters.filter((fighter) => fighter.sideId === ENEMY);

describe("a mission fought on the board", () => {
  it.each(LOOTING_HELL.missions.map((mission): [string, MissionDefinition] => [mission.id, mission]))("%s meets its own guards, armed, on its own battlefields", (_id, mission) => {
    const met = new Set<string>();
    for (const seed of SEEDS) {
      const opened = open(encounterOf(ctx, mission), seed);
      met.add(opened.battle.state.battle.board.terrainId);
      const guards = enemiesOf(opened);
      expect(guards).toHaveLength(mission.guards.groups.reduce((sum, group) => sum + group.count, 0));
      expect(new Set(guards.map((guard) => guard.recruitId))).toEqual(new Set(mission.guards.groups.map((group) => group.foe)));
      for (const guard of guards) expect(opened.battle.state.arms[guard.id]?.length, guard.recruitId).toBeGreaterThan(0);
      expect(opened.last().title).toBe(mission.name);
    }
    expect(met).toEqual(new Set(mission.terrains));
  });

  it("has a house to go into on the sunken farm, with guards in it", () => {
    const farm = LOOTING_HELL.missions.find(({ id }) => id === "sunken-farm")!;
    for (const seed of SEEDS) {
      const { board, fighters } = open(encounterOf(ctx, farm), seed).battle.state.battle;
      expect(fighters.some(({ sideId, at }) => sideId === ENEMY && board.floors.some((floor) => covers(floor, at)))).toBe(true);
    }
  });

  it("is fought on a battlefield of the size it names, or as small as its kind is by itself", () => {
    const { sizes, terrains } = LOOTING_HELL.battlefield!;
    const roomIn = (size: string | undefined) => {
      const { board } = open({ ...encounterOf(ctx, LOOTING_HELL.missions[0]!), size }).battle.state.battle;
      return { width: board.width, depth: board.depth, own: terrains.find(({ id }) => id === board.terrainId)!.size };
    };
    const { own, ...small } = roomIn(undefined);
    expect(small).toEqual(own);
    const depths = [small, ...sizes!.map(({ id }) => roomIn(id))].map(({ depth }) => depth);
    expect(depths).toEqual([...new Set(depths)].sort((a, b) => a - b));
    expect(depths).toHaveLength(sizes!.length + 1);
  });

  it("may be fought anywhere when it names no battlefield", () => {
    const encounter = { ...encounterOf(ctx, LOOTING_HELL.missions[0]!), terrains: [] };
    expect(new Set(SEEDS.map((seed) => open(encounter, seed).battle.state.battle.board.terrainId)).size).toBeGreaterThan(1);
  });

  it("pays its own prize alone: no coins for those struck down, as a chance fight does", () => {
    const [mission] = LOOTING_HELL.missions;
    const coins = (encounter: BattleEncounter | undefined) => {
      const { battle, reports } = open(encounter);
      const session = battle["deps"].session;
      session["current"] = { ...session.state, takedowns: { [roster.fighters[0]!.id]: 2 } };
      battle.handle({ type: "retreat" });
      battle.frame(FRAME);
      battle.handle({ type: "leave" });
      const [report] = reports;
      expect(report?.actions).toContainEqual(expect.objectContaining({ kind: "takedown", count: 2 }));
      return report?.loot.flatMap((share) => share.items).reduce((sum, item) => sum + item.amount, 0);
    };
    expect(coins(encounterOf(ctx, mission!))).toBe(0);
    expect(coins(undefined)).toBeGreaterThan(0);
  });
});

describe("the pace chosen for battles", () => {
  it("is how fast fighters go their ways, from the moment it is changed, and changes nothing of where they get", () => {
    const walked = (paces: readonly Pace[]) => {
      let pace = paces[0] as Pace;
      const { battle } = composeTactics({ roster, view: { show: () => {} }, random: new SeededRandom(2), pace: () => pace, finish: () => {} });
      battle.start();
      // Whoever can be seen from the edge already is sighted before the walk, which that would stop.
      battle.frame(FRAME);
      const walker = () => battle.state.battle.fighters.find((fighter) => fighter.sideId === PLAYER)!;
      battle.handle({ type: "chooseFighter", fighterId: walker().id });
      battle.handle({ type: "pointAtCell", at: { x: walker().at.x, z: walker().at.z + 6 } });
      pace = paces[0] as Pace;
      battle.frame(FRAME);
      const gaits = [walker().activity];
      let frames = 0;
      for (; walker().route.length > 0; frames++) {
        pace = paces[Math.min(frames, paces.length - 1)] as Pace;
        battle.frame(FRAME);
        if (walker().route.length > 0) gaits.push(walker().activity);
      }
      return { gaits: [...new Set(gaits)], frames, at: walker().at };
    };
    const [usual, fast, fastest] = PACES.map((pace) => walked([pace])) as [ReturnType<typeof walked>, ReturnType<typeof walked>, ReturnType<typeof walked>];
    expect(usual.gaits).toEqual(["walking"]);
    expect(fast.gaits).toEqual(["running"]);
    expect(fast.frames).toBeLessThan(usual.frames);
    expect(fastest.frames).toBeLessThan(fast.frames);
    expect([fast.at, fastest.at]).toEqual([usual.at, usual.at]);
    expect(walked([PACES[0]!, PACES[0]!, PACES[2]!])).toMatchObject({ gaits: ["walking", "running"], at: usual.at });
  });
});

describe("who fights on missions", () => {
  const kinds = [...LOOTING_HELL.warbandTypes.flatMap((type) => type.recruits), ...LOOTING_HELL.foes];

  it.each(kinds.map(({ id, figure }): [string, string | null | undefined] => [id, figure]))("%s has a figure of its own, in ordinary 3D and in pixel art", (_id, figure) => {
    for (const figures of [TRIAL_FIGURES.smooth, TRIAL_FIGURES.pixel]) {
      const drawn = figures(figure ?? "");
      expect(drawn).not.toBeNull();
      for (const model of [drawn!.body, ...drawn!.held.map((held) => held.model)]) expect(existsSync(join(PUBLIC, model)), model).toBe(true);
    }
  });

  it("are drawn as their kind says, on both sides", () => {
    const { battle } = open(encounterOf(ctx, LOOTING_HELL.missions[0]!));
    for (const fighter of battle.state.battle.fighters) {
      const own = kinds.find((kind) => kind.id === fighter.recruitId);
      expect(battle.kindOf(fighter)?.figure, `${fighter.sideId === PLAYER ? "own" : "enemy"} ${fighter.recruitId}`).toBe(own?.figure);
    }
  });
});
