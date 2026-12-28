import { describe, expect, it } from "vitest";
import type { HellLevel } from "../../../src/domain/model/hell";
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
  { id: "city", name: "The city", about: "", barrier: { words: "Walls.", why: "", lootId: TOE }, districts: [{ id: "tombs", name: "Tombs", about: "", raids: raids("t0", "t1") }] },
  { id: "river", name: "The river", about: "", barrier: { words: "Blood.", why: "", lootId: "arm" }, districts: [] },
  { id: "ice", name: "The ice", about: "", barrier: { words: "Cold.", why: "", lootId: TOE }, districts: [{ id: "lake", name: "Lake", about: "", raids: raids("i0") }] },
];

const band = (more: Partial<Warband> = {}): Warband => ({ ...newCampaign().warband, ...more });
const withToe = band({ stash: [{ lootId: TOE, amount: 1 }] });
const hell = new ChangingHell(HELL);
const raidIn = (districtId: string, warband: Warband) => hell.levelsFor(warband).flatMap(({ districts }) => districts).find(({ district }) => district.id === districtId)?.raid.id;

describe("the map of hell", () => {
  it("has the first level open to anybody, and one that a relic opens to whoever keeps it", () => {
    const open = (warband: Warband) => hell.levelsFor(warband).filter(({ isOpen }) => isOpen).map(({ level }) => level.id);
    expect(open(band())).toEqual(["edge"]);
    expect(open(band({ stash: [{ lootId: "coin", amount: 5 }] }))).toEqual(["edge"]);
    expect(open(withToe)).toEqual(["edge", "city"]);
  });

  it("shows every level, but knows of no district on one that is shut, nor on any below it, whatever would open that", () => {
    const levels = hell.levelsFor(withToe);
    expect(levels.map(({ level }) => level.id)).toEqual(["edge", "city", "river", "ice"]);
    expect(levels.map(({ districts }) => districts.length)).toEqual([2, 1, 0, 0]);
  });

  it("begins with the easiest raid of each district", () => {
    expect(["ferry", "market", "tombs"].map((id) => raidIn(id, band({ ...withToe, battlesPlayed: 0 })))).toEqual(["f0", "m0", "t0"]);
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
  const board = new DataDrivenMissionBoard({ missions: [forClient, forNobody, forOthers], hell: HELL });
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

  it("knows a raid as it knows a mission, whoever may be on it", () => {
    expect(board.mission("t1")?.id).toBe("t1");
    expect(board.mission("for-others")?.id).toBe("for-others");
    expect(board.mission("nothing")).toBeUndefined();
    expect(ids(board.everyMissionFor(band().typeId))).toEqual(["job", "for-nobody", "f0", "f1", "f2", "m0", "m1", "m2", "m3", "t0", "t1", "i0"]);
  });
});
