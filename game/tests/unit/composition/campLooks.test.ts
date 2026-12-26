import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { LoadAssetContainerAsync, NullEngine, Scene } from "@babylonjs/core";
import "@babylonjs/loaders/glTF";
import { describe, expect, it } from "vitest";
import { campLooks } from "../../../src/composition/campLooks";
import { homeForWarband } from "../../../src/domain/model/home";
import { piecesOf } from "../../../src/presentation/camp/babylon/raising/pieces";
import { liesIn, movesOf } from "../../../src/presentation/camp/onFoot/carrying";
import { arrangeBand } from "../../../src/presentation/camp/road/arrangeBand";
import type { CampFighter } from "../../../src/presentation/camp/road/arrangeBand";
import { arrangeVillagers, villagersOf } from "../../../src/presentation/camp/road/arrangeVillagers";
import { layCemetery } from "../../../src/presentation/camp/road/cemetery";
import { DOINGS, missionBoardOf } from "../../../src/presentation/camp/road/gathering";
import { besideOf } from "../../../src/presentation/camp/road/ground";
import type { GroundPoint } from "../../../src/presentation/camp/road/ground";
import { PLANKS } from "../../../src/presentation/camp/road/missionBoard";
import { POSES } from "../../../src/presentation/camp/road/poses";
import { layRoad } from "../../../src/presentation/camp/road/roadPlan";
import { CAMP_BUILDINGS, GATHERINGS } from "../../../src/themes/lootingHell/camp";
import { VILLAGERS } from "../../../src/themes/lootingHell/villagers";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { clipsOf } from "../admin/gameFiles";

const PUBLIC = fileURLToPath(new URL("../../../public/", import.meta.url));
const isMade = (model: string) => existsSync(`${PUBLIC}${model}`);
const looks = campLooks();
const warbands = LOOTING_HELL.warbandTypes.map((warband) => ({ warband, look: looks.lookFor(warband.id), buildings: homeForWarband(LOOTING_HELL.home, warband.id).improvements }));
const recruits = new Set(LOOTING_HELL.warbandTypes.flatMap((warband) => warband.recruits.map(({ id }) => id)));
/** The most fighters a camp is laid out for, and how near two of them may stand, in metres. */
const FULL_BAND = 20;
const ELBOW_ROOM = 0.6;
/** Even the plainest building is put up from more pieces than this. */
const FEWEST_PIECES = 20;
/** Whoever reads the missions stands at most this far before the board, in metres; a fighter is so wide to each side, and what stands nearer the reader than the last of these is behind them. */
const READER = { away: 3.6, shoulder: 0.45, behind: 0.2 };

describe("what each warband's camp is made of", () => {
  it.each(warbands)("has every model $warband.id's camp shows: its buildings at every level, its scenery and its fighters", ({ warband, look, buildings }) => {
    const { gathering, roadside, models } = look;
    for (const model of [...Object.values(models), ...[...gathering.scenery, ...roadside].map((scenery) => look.sceneryModel(scenery.model))]) expect(isMade(model), model).toBe(true);
    for (const { id, levels } of buildings) {
      for (const [index] of levels.entries()) {
        const model = look.buildingModel(id, index + 1);
        expect(model !== null && isMade(model), `${id}, level ${index + 1}`).toBe(true);
      }
    }
    for (const { id } of warband.recruits) {
      const figure = look.figureOf({ recruitId: id });
      expect(figure && [figure.body, figure.campClips ?? "no moves for the camp", ...figure.held.map(({ model }) => model)].every(isMade), id).toBe(true);
    }
  });

  it("has every move that somebody carried home needs, of them and of whoever carries them and sees to them there, for every kind of body", () => {
    const moves = [...liesIn(true), ...liesIn(false), ...movesOf("front").all, ...movesOf("rear").all, POSES.bless.clip, POSES.shovel.clip];
    const figures = warbands.flatMap(({ warband, look, buildings }) => [...warband.recruits.map(({ id }) => look.figureOf({ recruitId: id })), ...villagersOf(look, buildings.map(({ id }) => id)).map((id) => look.figureOf({ villagerId: id }))]);
    const files = new Set(figures.flatMap((figure) => figure?.campClips ?? []));
    expect(files.size).toBeGreaterThan(1);
    for (const file of files) {
      const has = clipsOf(`/${file}`);
      expect(moves.filter((move) => !has.includes(move)), file).toEqual([]);
    }
  });

  it.each(warbands)("has a priest and a gravedigger for the funerals of $warband.id", ({ look: { cemeteryLife } }) => {
    expect([...cemeteryLife.gate, ...cemeteryLife.graveside].flatMap(({ atFunerals }) => atFunerals ?? []).toSorted()).toEqual(["bless", "shovel"]);
  });

  it.each(warbands)("has somebody at every building of $warband.id's camp, and villagers about whatever was built, some of whom lend a hand", ({ look, buildings }) => {
    for (const { id } of buildings) expect(villagersOf(look, [id]).length, id).toBeGreaterThan(villagersOf(look, []).length);
    const everybody = villagersOf(look, buildings.map(({ id }) => id)).map((id) => ({ id, villager: look.villager(id), figure: look.figureOf({ villagerId: id }) }));
    for (const { id, villager, figure } of everybody) {
      expect(villager?.sayings.length, id).toBeGreaterThan(1);
      expect(figure?.body, id).toContain(id);
      expect(figure && [figure.body, figure.campClips ?? "no moves for the camp", ...figure.held.map(({ model }) => model)].every(isMade), id).toBe(true);
    }
    // Two carry a stretcher when nobody in the band can.
    expect(look.gathering.villagers.filter(({ villager }) => look.villager(villager)?.lendsAHand).length).toBeGreaterThanOrEqual(2);
    expect(look.villager("nobody")).toBeNull();
    expect(look.figureOf({ villagerId: "nobody" })).toBeNull();
  });

  it("has a place in some camp for every villager there is", () => {
    const seen = new Set(warbands.flatMap(({ look, buildings }) => villagersOf(look, buildings.map(({ id }) => id))));
    expect([...VILLAGERS.keys()].filter((id) => !seen.has(id))).toEqual([]);
  });

  it.each(warbands)("has every building of $warband.id's camp go up piece by piece, and keep some of the level below where the model says so", async ({ look, buildings }) => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    const read = async (model: string | null) => {
      const { meshes } = await LoadAssetContainerAsync(new Uint8Array(readFileSync(`${PUBLIC}${model}`)), scene, { pluginExtension: ".glb" });
      const [mesh] = meshes.filter((each) => each.getTotalVertices() > 0);
      return mesh ? piecesOf(mesh) : [];
    };
    for (const { id, levels } of buildings) {
      let below = await read(look.models.emptyPlot);
      for (const index of levels.keys()) {
        const pieces = await read(look.buildingModel(id, index + 1));
        const said = `${id}, level ${index + 1}: is it made of the pieces it says? Run pipeline/camp/raising.py`;
        // One that says nothing, or what doesn't fit it, comes as a single piece.
        expect(pieces.length, said).toBeGreaterThan(FEWEST_PIECES);
        expect(new Set(pieces.map(({ way }) => way)).size, said).toBeGreaterThan(2);
        const kept = pieces.flatMap(({ stood }) => stood ?? []);
        expect(kept.filter(({ piece }) => piece >= below.length), said).toEqual([]);
        expect(new Set(kept.map(({ piece }) => piece)).size, said).toBe(kept.length);
        below = pieces;
      }
    }
    engine.dispose();
  });

  it("has a model for everything a band may carry home but coin", () => {
    const [first] = LOOTING_HELL.warbandTypes;
    if (!first) throw new Error("No warbands");
    for (const { id, kind } of LOOTING_HELL.loot) {
      const model = looks.lookFor(first.id).lootModel(id);
      expect(kind === "currency" ? model === null : model !== null && isMade(model), id).toBe(true);
    }
  });

  it("gathers each warband where its type says, and one that doesn't say where bands usually do", () => {
    const [first] = LOOTING_HELL.warbandTypes;
    if (!first) throw new Error("No warbands");
    const gatheringOf = (gathersAt?: string) => campLooks(undefined, [{ ...first, ...(gathersAt ? { gathersAt } : { gathersAt: undefined as never }) }]).lookFor(first.id).gathering.id;
    expect(gatheringOf("tavern")).toBe("tavern");
    expect(gatheringOf()).toBe("street");
    expect(() => gatheringOf("moon")).toThrow();
    expect(() => looks.lookFor("nobody")).toThrow();
  });

  it("has somebody stand in for a fighter whose figure isn't made, or whose type was deleted since they were hired", () => {
    const [first] = LOOTING_HELL.warbandTypes;
    const [recruit] = first?.recruits ?? [];
    if (!first || !recruit) throw new Error("No fighters");
    const look = campLooks(undefined, [{ ...first, recruits: [{ ...recruit, figure: "never-made" }] }]).lookFor(first.id);
    expect(look.figureOf({ recruitId: recruit.id })).not.toBeNull();
    expect(look.figureOf({ recruitId: "deleted-since" })).toEqual(look.figureOf({ recruitId: recruit.id }));
    expect(look.buildingModel("nowhere", 1)).toBeNull();
    expect(look.lifeAt("nowhere")).toEqual({});
  });

  it("shows a fighter that is a creature as itself, not as whoever stands in", () => {
    const [first] = LOOTING_HELL.warbandTypes;
    const [recruit] = first?.recruits ?? [];
    if (!first || !recruit) throw new Error("No fighters");
    const figure = campLooks(undefined, [{ ...first, recruits: [{ ...recruit, figure: "hellhound" }] }]).lookFor(first.id).figureOf({ recruitId: recruit.id });
    expect(figure?.body).toContain("hellhound");
    expect(isMade(figure?.body ?? "")).toBe(true);
  });

  it("names only things there are: what one does, the groups one sits with, the fighters a building suits", () => {
    for (const { seats, groups, leader, scenery, villagers } of Object.values(GATHERINGS)) {
      for (const { doing } of villagers) expect(DOINGS).toContain(doing);
      expect(DOINGS).toContain(leader.doing);
      for (const seat of seats) {
        expect(DOINGS).toContain(seat.doing);
        expect(DOINGS).toContain(seat.alone);
        expect(Object.keys(groups)).toContain(seat.group);
      }
      expect(scenery.filter((thing) => "opens" in thing)).toHaveLength(1);
    }
    for (const life of Object.values(CAMP_BUILDINGS)) {
      for (const { doing } of life.keepers) expect(DOINGS).toContain(doing);
      for (const post of life.posts) {
        expect(DOINGS).toContain(post.doing);
        for (const recruit of post.suits) expect(recruits).toContain(recruit);
      }
    }
  });

  it.each(warbands)("leaves nobody and nothing standing between $warband.id's mission board and whoever reads it", ({ look: { gathering } }) => {
    const board = missionBoardOf(gathering);
    if (!board) throw new Error("No board");
    const reader = besideOf(board, { x: 0, out: PLANKS.out + READER.away, turn: 0 });
    const [towards, along] = [{ x: (board.x - reader.x) / READER.away, z: (board.z - reader.z) / READER.away }, READER.away];
    const between = ({ x, z }: GroundPoint) => {
      const ahead = (x - reader.x) * towards.x + (z - reader.z) * towards.z;
      const aside = Math.abs((x - reader.x) * towards.z - (z - reader.z) * towards.x);
      return ahead > READER.behind && ahead < along - READER.behind && aside < (PLANKS.wide / 2) * (ahead / along) + READER.shoulder;
    };
    const things = [...gathering.scenery.filter((thing) => thing !== board), ...gathering.seats, ...gathering.beds, ...gathering.villagers, gathering.leader, gathering.hire];
    expect(things.filter(between)).toEqual([]);
  });

  it.each(warbands)("finds room for a full band of $warband.id, wounded or not, with nobody on anybody's toes", ({ warband, look, buildings }) => {
    const plan = layRoad(buildings.map(({ id }) => ({ id, heals: Boolean(look.lifeAt(id).beds) })));
    const apart = (a: GroundPoint, b: GroundPoint) => Math.hypot(a.x - b.x, a.z - b.z);
    for (const [hurt, level, dead] of [[0, 2, 0], [1, 1, 1], [4, 2, 30], [0, 3, 0], [4, 0, 0]] as const) {
      const band = Array.from({ length: FULL_BAND }, (_, index): CampFighter => ({ id: `f${index}`, recruitId: warband.recruits[index % warband.recruits.length]?.id ?? "", leads: index === 0, recovering: index > 0 && index <= hurt, owed: false }));
      const places = plan.plots.map((plot) => ({ plot, level, life: look.lifeAt(plot.id) }));
      const { fighters, bedside } = arrangeBand(band, look.gathering, places);
      const villagers = arrangeVillagers(look, { buildings: places, cemetery: layCemetery(dead), bedside });
      expect(fighters).toHaveLength(FULL_BAND);
      const everybody = [...fighters, ...villagers];
      for (const one of everybody) for (const other of everybody) if (one.id < other.id) expect(apart(one, other), `${one.id} ${one.doing}, ${other.id} ${other.doing}`).toBeGreaterThan(ELBOW_ROOM);
    }
  });
});
