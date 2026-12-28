import { describe, expect, it } from "vitest";
import type { HellLevel } from "../../../src/domain/model/hell";
import type { HomeDefinition } from "../../../src/domain/model/home";
import { EMPTY_HOME } from "../../../src/domain/model/home";
import type { LootDefinition } from "../../../src/domain/model/loot";
import type { MissionDefinition } from "../../../src/domain/model/mission";
import type { Warband } from "../../../src/domain/model/warband";
import { ChangingHell } from "../../../src/rules/missions/changingHell";
import { DataDrivenMissionBoard } from "../../../src/rules/missions/dataDrivenMissionBoard";
import { newCampaign } from "../support/fixtures";

const mission = (id: string, more: Partial<MissionDefinition> = {}): MissionDefinition => ({ id, name: id, description: "", reward: [], guards: { name: "Imps", groups: [{ foe: "imp", count: 1 }] }, ...more });
const raids = (...ids: readonly string[]) => ids.map((id) => mission(id));
const TOE = "toe";
const HELL: readonly HellLevel[] = [
  { id: "edge", name: "The edge", about: "", districts: [{ id: "ferry", name: "Ferry", about: "", raids: raids("f0", "f1", "f2") }, { id: "market", name: "Market", about: "", raids: raids("m0", "m1", "m2", "m3") }] },
  { id: "city", name: "The city", about: "", barrier: { words: "Walls.", why: "", lootId: TOE, foundAfter: 2 }, districts: [{ id: "tombs", name: "Tombs", about: "", raids: raids("t0", "t1") }] },
  { id: "river", name: "The river", about: "", barrier: { words: "Blood.", why: "", lootId: "arm", foundAfter: 1 }, districts: [] },
  { id: "ice", name: "The ice", about: "", barrier: { words: "Cold.", why: "", lootId: TOE, foundAfter: 0 }, districts: [{ id: "lake", name: "Lake", about: "", raids: raids("i0") }] },
];

const band = (more: Partial<Warband> = {}): Warband => ({ ...newCampaign().warband, ...more });
const TOE_KEPT = [{ lootId: TOE, amount: 1 }];
const inTheCity = band({ waysOpened: ["city"] });
const hell = new ChangingHell(HELL);
const raidIn = (districtId: string, warband: Warband) => hell.knownTo(warband).levels.flatMap(({ districts }) => districts).find(({ district }) => district.id === districtId)?.raid.id;

describe("the map of hell", () => {
  const levelsKnown = (warband: Warband) => hell.knownTo(warband).levels.map(({ level }) => level.id);
  const wayFrom = (warband: Warband) => {
    const { below } = hell.knownTo(warband);
    return below && { levelId: below.levelId, isFound: below.isFound, canOpen: below.canOpen };
  };

  it("has the first level open to anybody, with what goes on there, and tells of no other", () => {
    expect(levelsKnown(band())).toEqual(["edge"]);
    expect(hell.knownTo(band()).levels[0]?.districts).toHaveLength(2);
  });

  it("has the way down found by as many different raids of the level over it as it says, and by nothing else", () => {
    const done = (...missionsDone: readonly string[]) => wayFrom(band({ missionsDone }));
    for (const isntEnough of [done(), done("f0"), done("f0", "a mission", "t0")]) expect(isntEnough).toEqual({ levelId: "city", isFound: false, canOpen: false });
    expect(done("f0", "m2")).toEqual({ levelId: "city", isFound: true, canOpen: false });
  });

  it("has whoever keeps the relic find where it fits, but opens nothing by itself", () => {
    expect(wayFrom(band({ stash: TOE_KEPT }))).toEqual({ levelId: "city", isFound: true, canOpen: true });
    expect(levelsKnown(band({ stash: TOE_KEPT }))).toEqual(["edge"]);
    expect(wayFrom(band({ stash: [{ lootId: "arm", amount: 1 }] }))).toMatchObject({ isFound: false });
  });

  it("goes down level by level: a way that was opened leads no further than to the next that is barred", () => {
    expect(levelsKnown(inTheCity)).toEqual(["edge", "city"]);
    expect(wayFrom({ ...inTheCity, missionsDone: ["f0", "f1", "f2"] })).toMatchObject({ levelId: "river", isFound: false });
    expect(levelsKnown(band({ waysOpened: ["ice"], stash: TOE_KEPT }))).toEqual(["edge"]);
    const atTheBottom = band({ waysOpened: ["city", "river", "ice"] });
    expect(levelsKnown(atTheBottom)).toEqual(["edge", "city", "river", "ice"]);
    expect(wayFrom(atTheBottom)).toBeNull();
  });

  it("begins with the easiest raid of each district", () => {
    expect(["ferry", "market", "tombs"].map((id) => raidIn(id, band({ ...inTheCity, battlesPlayed: 0 })))).toEqual(["f0", "m0", "t0"]);
  });

  it("has something else go on in a district after every mission, and each raid there before the first comes back", () => {
    for (const [district, count] of [["ferry", 3], ["market", 4]] as const) {
      for (const id of ["one", "another", "a third"]) {
        const met = Array.from({ length: count * 2 }, (_, battlesPlayed) => raidIn(district, band({ id, battlesPlayed })));
        expect(new Set(met.slice(0, count)).size).toBe(count);
        expect(met.slice(count)).toEqual(met.slice(0, count));
      }
    }
  });

  it("isn't gone through in the same order by every band, but always so by the same one", () => {
    const after = (id: string) => raidIn("market", band({ id, battlesPlayed: 1 }));
    expect(new Set(Array.from({ length: 20 }, (_, id) => after(`band ${id}`))).size).toBeGreaterThan(1);
    expect(after("band 1")).toBe(after("band 1"));
  });
});

describe("the board of missions", () => {
  const forClient = mission("job", { client: "priest" });
  const forNobody = mission("for-nobody");
  const forOthers = mission("for-others", { warbands: ["somebody-else"] });
  const LOOT: readonly LootDefinition[] = [{ id: "coin", name: "Coin", kind: "currency" }, { id: "toe", name: "Toe", kind: "item", kept: true }];
  const level = { cost: 1, upkeep: 0, effects: [], summary: "" };
  const HOME: HomeDefinition = { improvements: [{ id: "tavern", name: "Tavern", kindName: "", levels: [level] }, { id: "shrine", name: "Shrine", kindName: "", levels: [level, level], keepsRelics: true, warbands: [band().typeId] }] };
  const board = new DataDrivenMissionBoard({ missions: [forClient, forNobody, forOthers], hell: HELL, loot: LOOT, home: HOME });
  const ids = (missions: readonly MissionDefinition[]) => missions.map(({ id }) => id);

  it("offers a band the special missions meant for it, and none of what goes on in hell", () => {
    expect(ids(board.missionsFor(band()))).toEqual(["job", "for-nobody"]);
  });

  it("no longer offers what a client asked for once the band has done it, but goes on offering what nobody did", () => {
    expect(ids(board.missionsFor(band({ missionsDone: ["job", "for-nobody", "f0"] })))).toEqual(["for-nobody"]);
  });

  it("knows which missions a band does but once, done or not: those that somebody asked for", () => {
    expect(ids(board.missionsDoneOnceBy(band().typeId))).toEqual(["job"]);
  });

  it("keeps a band from a mission for a relic until it has built where it keeps them, and from no other", () => {
    const forRelic = mission("for-relic", { reward: [{ lootId: "toe", min: 1, max: 1 }] });
    const forCoin = mission("for-coin", { reward: [{ lootId: "coin", min: 1, max: 9 }] });
    const homes = [EMPTY_HOME, { levels: { tavern: 1 } }, { levels: {}, building: { shrine: 2 } }];
    for (const home of homes) {
      expect(board.barTo(forRelic, band(), home)).toEqual({ code: "noPlaceForRelic", improvementId: "shrine" });
      expect(board.barTo(forCoin, band(), home)).toBeNull();
    }
    expect(board.barTo(forRelic, band(), { levels: { shrine: 1 } })).toBeNull();
    // A band that could never build any such place isn't kept waiting for one.
    expect(board.barTo(forRelic, band({ typeId: "somebody-else" }), EMPTY_HOME)).toBeNull();
  });

  it("knows a raid as it knows a mission, whoever may be on it", () => {
    expect(board.mission("t1")?.id).toBe("t1");
    expect(board.mission("for-others")?.id).toBe("for-others");
    expect(board.mission("nothing")).toBeUndefined();
    expect(ids(board.everyMissionFor(band().typeId))).toEqual(["job", "for-nobody", "f0", "f1", "f2", "m0", "m1", "m2", "m3", "t0", "t1", "i0"]);
  });
});
