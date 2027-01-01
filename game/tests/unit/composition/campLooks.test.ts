import type { Mesh } from "@babylonjs/core";
import { LoadAssetContainerAsync, NullEngine, Scene } from "@babylonjs/core";
import "@babylonjs/loaders/glTF";
import { describe, expect, it } from "vitest";
import { campLooks } from "../../../src/composition/campLooks";
import { keptByClient } from "../../../src/domain/model/mission";
import { partOf } from "../../../src/presentation/battle/babylon/babylonThings";
import { thingsWithComponents } from "../../../src/presentation/camp/components/bearersInCamp";
import { COMPONENTS } from "../../../src/presentation/camp/components/components";
import { movesOf } from "../../../src/presentation/camp/onFoot/carrying/moves";
import { fallsOff } from "../../../src/presentation/camp/onFoot/mishaps/fallsOff";
import { TIPPED } from "../../../src/presentation/camp/onFoot/settingDown/tipped";
import { liesIn } from "../../../src/presentation/camp/onFoot/stretcher";
import { piecesOf } from "../../../src/presentation/camp/raising/pieces";
import type { CampFighter } from "../../../src/presentation/camp/road/arrangeBand";
import { arrangeBand } from "../../../src/presentation/camp/road/arrangeBand";
import { villagersOf } from "../../../src/presentation/camp/road/arrangeVillagers";
import { layCemetery } from "../../../src/presentation/camp/road/cemetery";
import { asRoadsideBuilding, DOINGS, isThere } from "../../../src/presentation/camp/road/gathering";
import type { Gathering } from "../../../src/presentation/camp/road/gathering";
import type { GroundPoint } from "../../../src/presentation/camp/road/ground";
import { besideOf, turnedBetween } from "../../../src/presentation/camp/road/ground";
import { lookIn } from "../../../src/presentation/camp/road/lookIn";
import { POSES } from "../../../src/presentation/camp/road/poses";
import { layRoad } from "../../../src/presentation/camp/road/roadPlan";
import { allScenery, missionBoardOf, namedSpots } from "../../../src/presentation/camp/road/sceneryNow";
import { BEFORE_CAMP, CAMP_BUILDINGS, GATHERINGS } from "../../../src/themes/lootingHell/camp";
import { VILLAGERS_FILED } from "../../../src/themes/lootingHell/figures";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { VILLAGERS } from "../../../src/themes/lootingHell/villagers";
import { clipsOf } from "../admin/gameFiles";
import { FIGURES_DRAWN } from "../support/dressedFighters";
import { isServed, readModel } from "../support/publicFiles";
import { robbedOf } from "../support/strayFinds";
import { CAMP_PLACES, wholeCampOf } from "../support/campPlaces";

const looks = campLooks();
const warbands = LOOTING_HELL.warbandTypes.map((warband) => ({ warband, look: looks.lookFor(warband.id), buildings: wholeCampOf(warband.id).improvements }));
const recruits = new Set(LOOTING_HELL.warbandTypes.flatMap((warband) => warband.recruits.map(({ id }) => id)));
const DROLLERIES = (LOOTING_HELL.drolleries ?? []).map(({ id }) => id);
/** The most fighters a camp is laid out for. */
const FULL_BAND = 20;
/** Even the plainest building is put up from more pieces than this. */
const FEWEST_PIECES = 20;
/** Whoever reads the missions stands at most this far before the board, in metres; a fighter is so wide to each side, and what stands nearer the reader than the last of these is behind them. */
const READER = { away: 3.6, shoulder: 0.45, behind: 0.2 };

describe("what each warband's camp is made of", () => {
  it.each(warbands)("has every model $warband.id's camp shows: its buildings at every level, its scenery and its fighters", ({ warband, look, buildings }) => {
    const scenery = allScenery(look);
    for (const model of [...Object.values(look.models), ...scenery.map((thing) => look.sceneryModel(thing.model))]) expect(isServed(model), model).toBe(true);
    // What comes and goes does so with a drollery there is.
    expect(scenery.flatMap(({ during, unless }) => [during ?? [], unless ?? []].flat()).filter((id) => !DROLLERIES.includes(id))).toEqual([]);
    for (const { id, levels } of buildings) {
      for (const [index] of levels.entries()) {
        const model = look.buildingModel(id, index + 1);
        expect(model !== null && isServed(model), `${id}, level ${index + 1}`).toBe(true);
      }
    }
    for (const { id } of warband.recruits) {
      const figure = look.figureOf({ recruitId: id });
      expect(figure && [figure.body, figure.campClips ?? "no moves for the camp", ...figure.held.map(({ model }) => model)].every(isServed), id).toBe(true);
    }
  });

  it("has every move that somebody carried home needs, of them and of whoever carries them and sees to them there, for every kind of body but a dog's", () => {
    const moves = [...liesIn(true), ...liesIn(false), ...(["front", "rear"] as const).flatMap((bearer) => [...movesOf(bearer).all, ...TIPPED.movesOf(bearer), ...fallsOff(() => []).movesOf(bearer)]), POSES.bless.clip, POSES.shovel.clip, POSES.dig.clip];
    const figures = warbands.flatMap(({ warband, look, buildings }) => [...warband.recruits.map(({ id }) => look.figureOf({ recruitId: id })), ...villagersOf(look, buildings.map(({ id }) => id), DROLLERIES).map((id) => look.figureOf({ villagerId: id }))]).filter((figure) => !figure?.creature);
    expect(new Set(figures.map((figure) => figure?.campClips)).size).toBeGreaterThan(1);
    for (const figure of figures) {
      // Standing and walking with empty hands they play as they do in a battle, from their own model.
      const has = [figure?.body, figure?.campClips].flatMap((file) => (file ? clipsOf(`/${file}`) : []));
      expect(moves.filter((move) => !has.includes(move)), figure?.body).toEqual([]);
    }
  });

  it.each(warbands)("has a priest and a gravedigger for the funerals of $warband.id", ({ look: { cemeteryLife } }) => {
    expect([...cemeteryLife.gate, ...cemeteryLife.graveside].flatMap(({ atFunerals }) => atFunerals ?? []).toSorted()).toEqual(["bless", "shovel"]);
  });

  it.each(warbands)("has somebody at every building of $warband.id's camp, and villagers about whatever was built, some of whom lend a hand", ({ look, buildings }) => {
    for (const { id } of buildings) expect(villagersOf(look, [id]).length, id).toBeGreaterThan(villagersOf(look, []).length);
    const everybody = villagersOf(look, buildings.map(({ id }) => id), DROLLERIES).map((id) => ({ id, villager: look.villager(id), figure: look.figureOf({ villagerId: id }) }));
    for (const { id, villager, figure } of everybody) {
      expect(villager?.sayings.length, id).toBeGreaterThan(1);
      expect(figure?.body, id).toContain(VILLAGERS_FILED.get(id));
      expect(figure && [figure.body, figure.campClips ?? "no moves for the camp", ...figure.held.map(({ model }) => model)].every(isServed), id).toBe(true);
    }
    // Two carry a stretcher when nobody in the band can.
    expect(look.gathering.villagers.filter(({ villager }) => look.villager(villager)?.lendsAHand).length).toBeGreaterThanOrEqual(2);
    expect(look.villager("nobody")).toBeNull();
    expect(look.figureOf({ villagerId: "nobody" })).toBeNull();
  });

  it("has a place in some camp for every villager there is", () => {
    const seen = new Set([...warbands.flatMap(({ look, buildings }) => villagersOf(look, buildings.map(({ id }) => id), DROLLERIES))]);
    expect([...VILLAGERS.keys()].filter((id) => !seen.has(id))).toEqual([]);
  });

  it("calls every villager by a name of their own, not by their trade, which is said beside it", () => {
    const villagers = [...VILLAGERS.values()];
    expect(new Set(villagers.map(({ name }) => name)).size).toBe(villagers.length);
    for (const { id, name, trade } of villagers) {
      expect(trade, id).not.toBe("");
      expect(name.toLowerCase(), id).not.toContain(trade.toLowerCase());
    }
  });

  it.each(warbands)("has every building of $warband.id's camp go up piece by piece, and keep some of the level below where the model says so", async ({ look, buildings }) => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    const read = async (model: string | null) => {
      const { meshes } = await LoadAssetContainerAsync(await readModel(model ?? "none"), scene, { pluginExtension: ".glb" });
      const [mesh] = meshes.filter((each) => each.getTotalVertices() > 0);
      return mesh ? piecesOf(partOf(mesh as Mesh)) : [];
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

  it("has a model for everything a band may carry home, for coin that of what it is carried in", () => {
    const [first] = LOOTING_HELL.warbandTypes;
    if (!first) throw new Error("No warbands");
    const look = looks.lookFor(first.id);
    for (const { id, kind, carried, kept } of LOOTING_HELL.loot) {
      const [model, asRelic] = [look.lootModel(id), look.relicModel(id)];
      if (kind === "item" || carried) { for (const made of [model, asRelic]) expect(made !== null && isServed(made), id).toBe(true); }
      if (carried) expect(kept ? asRelic : model, id).toContain(carried.prop);
    }
  });

  it("has a model for every weapon a fighter type carries, in each way of drawing its hands", () => {
    for (const [, figures] of FIGURES_DRAWN) {
      for (const { id, recruits } of LOOTING_HELL.warbandTypes) {
        const look = campLooks(figures).lookFor(id);
        const weapons = recruits.flatMap(({ equipment }) => equipment).filter((carried) => LOOTING_HELL.equipment.find((item) => item.id === carried)?.weapon);
        expect(weapons.length).toBeGreaterThan(0);
        for (const weapon of weapons) expect(isServed(look.weaponModel(weapon) ?? ""), weapon).toBe(true);
        expect([look.weaponModel("breastplate"), look.weaponModel("made up")]).toEqual([null, null]);
      }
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
    expect(isServed(figure?.body ?? "")).toBe(true);
  });

  it("names only things there are: what one does, the groups one sits with, the fighters a building suits", () => {
    for (const { seats, groups, leader, villagers } of [...Object.values(GATHERINGS), BEFORE_CAMP as Gathering]) {
      for (const { doing } of villagers) expect(DOINGS).toContain(doing);
      expect(DOINGS).toContain(leader.doing);
      for (const seat of seats) {
        expect(DOINGS).toContain(seat.doing);
        expect(DOINGS).toContain(seat.alone);
        expect(Object.keys(groups)).toContain(seat.group);
      }
    }
    for (const life of Object.values(CAMP_BUILDINGS)) {
      for (const { doing } of life.keepers) expect(DOINGS).toContain(doing);
      for (const post of life.posts) {
        expect(DOINGS).toContain(post.doing);
        for (const recruit of post.suits) expect(recruits).toContain(recruit);
      }
    }
  });

  it.each(warbands)("gives nobody and nothing in $warband.id's camp a component that there is none of", ({ look, buildings }) => {
    const { graves } = look.cemeteryLife;
    const borne = [...namedSpots(look).map(([, { components }]) => components), ...buildings.map(({ id }) => look.lifeAt(id).components), ...[...VILLAGERS.keys()].map((id) => look.villager(id)?.components), graves];
    for (const name of borne.flatMap((components) => Object.keys(components ?? {}))) expect(Object.keys(COMPONENTS)).toContain(name);
  });

  it.each(warbands)("has all that a stray may bring to $warband.id's camp stolen from somewhere, where it has a den, and nothing else", ({ look, buildings }) => {
    const things = [...namedSpots(look).map(([, { components }]) => components), ...buildings.map(({ id }) => look.lifeAt(id).components), look.cemeteryLife.graves].flatMap((components) => components ?? []);
    if (!things.some(({ hoards }) => hoards)) return;
    expect([...new Set(things.flatMap((components) => robbedOf(components)))].toSorted()).toEqual((LOOTING_HELL.finds ?? []).map(({ id }) => id).toSorted());
  });

  it.each(warbands)("has a place in $warband.id's camp for everything that those who live there have missions bring them, whatever is built", ({ look, buildings }) => {
    const plan = layRoad(buildings.map(({ id }) => asRoadsideBuilding(id, look.lifeAt(id))));
    const highest = Math.max(...buildings.map(({ levels }) => levels.length));
    // Some live here from the beginning, others come with what is built.
    for (let level = 0; level <= highest; level += 1) {
      const built = level === 0 ? [] : buildings.map(({ id, levels }) => ({ plot: plan.plots.find((plot) => plot.id === id)!, level: Math.min(level, levels.length), life: look.lifeAt(id), isWhole: true }));
      const places = thingsWithComponents(look, { buildings: built, cemetery: layCemetery(0), drolleries: DROLLERIES }).flatMap(({ components: { stows = [] }, level: at = 1 }) => [stows].flat().filter((place) => isThere(place, at)).map(({ whose }) => whose));
      const living = new Set(villagersOf(look, built.map(({ plot }) => plot.id), DROLLERIES));
      const brought = LOOTING_HELL.missions.flatMap((mission) => (mission.client && keptByClient(mission, LOOTING_HELL.loot) !== null ? [mission.client] : []));
      const theirs = (all: readonly string[]) => all.filter((id) => living.has(id)).toSorted();
      expect(theirs(places), `level ${level}`).toEqual(theirs(brought));
      expect(places.filter((whose) => !brought.includes(whose))).toEqual([]);
    }
  });

  it.each(warbands)("leaves nobody and nothing standing between $warband.id's mission board and whoever reads it, wherever the camp is by then", ({ look: whole, buildings }) => {
    const board = missionBoardOf(whole);
    if (!board) throw new Error("No board");
    const { scale = 1, planks } = board;
    const along = READER.away * scale;
    const reader = besideOf({ ...board, turn: turnedBetween(0, board.turn + (planks.turn ?? 0)) }, { x: 0, out: planks.out + READER.away, turn: 0 }, scale);
    const towards = { x: (board.x - reader.x) / along, z: (board.z - reader.z) / along };
    const between = ({ x, z }: GroundPoint) => {
      const ahead = (x - reader.x) * towards.x + (z - reader.z) * towards.z;
      const aside = Math.abs((x - reader.x) * towards.z - (z - reader.z) * towards.x);
      return ahead > READER.behind && ahead < along - READER.behind && aside < ((planks.wide * scale) / 2) * (ahead / along) + READER.shoulder;
    };
    for (const place of CAMP_PLACES) {
      const plan = layRoad(buildings.map(({ id }) => asRoadsideBuilding(id, whole.lifeAt(id))), place);
      const { gathering, roadside } = lookIn(whole, plan);
      const things = [...gathering.scenery, ...roadside.filter((thing) => thing !== board), ...plan.plots, ...gathering.seats, ...gathering.beds, ...gathering.moreBeds, ...gathering.villagers, gathering.leader, gathering.hire];
      expect(things.filter(between), `place ${place.site}`).toEqual([]);
    }
  });

  it.each(warbands)("finds a place for each of a full band of $warband.id, wounded or not", ({ warband, look, buildings }) => {
    const plan = layRoad(buildings.map(({ id }) => asRoadsideBuilding(id, look.lifeAt(id))));
    for (const [hurt, level] of [[0, 0], [1, 1], [4, 2], [0, 3]] as const) {
      const band = Array.from({ length: FULL_BAND }, (_, index): CampFighter => ({ id: `f${index}`, recruitId: warband.recruits[index % warband.recruits.length]?.id ?? "", leads: index === 0, recovering: index > 0 && index <= hurt, owed: false }));
      const { fighters } = arrangeBand(band, look.gathering, plan.plots.map((plot) => ({ plot, level, life: look.lifeAt(plot.id), isWhole: true })));
      expect(new Set(fighters.map(({ x, z }) => `${x} ${z}`)).size, `${hurt} hurt, level ${level}`).toBe(FULL_BAND);
    }
  });
});
