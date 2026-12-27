import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { Matrix, NullEngine, Scene, Vector3 } from "@babylonjs/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { TacticalState } from "../../../src/domain/battle/tacticalState";
import type { TacticalViewModel } from "../../../src/application/battle/tactics/tacticalModel";
import { gridOf } from "../../../src/composition/battlefieldProviders";
import { bandSizeFrom, MOST_A_SIDE, composeTrial, FIRST_TRIAL_LOOK, moodFrom, placeFrom, TRIAL_BAND_SIZES, TRIAL_MOODS, trialLooks, trialPlaces } from "../../../src/composition/composeTrial";
import { TRIAL_FIGURES } from "../../../src/composition/trialFigures";
import { swinging } from "../../../src/domain/battle/blow";
import { SeededRandom } from "../../../src/infrastructure/random/seededRandom";
import { FighterCrowd } from "../../../src/presentation/battle/babylon/fighterCrowd";
import { fitMatrix, heldModelOf } from "../../../src/presentation/battle/babylon/heldModel";
import { ModelLibrary } from "../../../src/presentation/battle/babylon/modelLibrary";
import type { FighterFigure } from "../../../src/presentation/battle/fighterFigure";
import type { TrialFigures } from "../../../src/presentation/battle/trialFigure";
import { openingOnBand } from "../../../src/presentation/battle/tactics/openingView";
import { HexSpace } from "../../../src/rules/battle/hexSpace";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { DRESSED_MODELS } from "../../../src/themes/trialBattle/dressedModels";
import { TRIAL_BANDS } from "../../../src/themes/trialBattle/trialBands";
import { boardOf, fighterOf, USUAL_STRIKE } from "../support/battleFixtures";
import { DRESSED_FIGHTERS } from "../support/dressedFighters";

const PUBLIC = join(import.meta.dirname, "../../../public");
const read = (url: string) => Promise.resolve(new Uint8Array(readFileSync(join(PUBLIC, url))));
const BIGGEST = MOST_A_SIDE;
const PLACES = trialPlaces("bright");
const KINDS = [...new Set(TRIAL_BANDS.flatMap((band) => band.recruits.map((recruit) => recruit.id)))];
/** Everyone the figures on trial draw: the trial's own fighters, and those that only missions field. */
const EVERYONE = [...new Set([...KINDS, ...DRESSED_FIGHTERS])];
const CREATURES = ["flayer", "hellhound"];
const PLAYED = ["idle", "walk", "attack", "hit", "death"];
/** The bone a figure strikes with: at the tip of what it strikes with, or where it holds the weapon the game gives it. */
const STRIKES = "socket_hand_r";
/** How broad a held thing may be across its length, in metres: the broadest is a crossbow, made larger for pixel art. */
const WIDEST_HELD = 0.9;
/** How near its target's middle a blow must come to be seen to land, and how far past it would come out behind, in metres. */
const LANDS = 0.4;
const HALF_A_BODY = 0.2;
/** How near to as far as it gets what strikes must be as the blow lands, in metres. */
const ARRIVED = 0.1;
const FRAME = 1 / 30;
const SPOT = { x: 10, z: 10 };

function trial(fightersASide: number, seed = 3, place = "") {
  const shown: TacticalViewModel[] = [];
  let finished = 0;
  const { battle } = composeTrial({ fightersASide, place: placeFrom(`?place=${place}`), view: { show: (model) => shown.push(model) }, random: new SeededRandom(seed), finish: () => (finished += 1) });
  battle.start();
  return { battle, last: () => shown.at(-1) as TacticalViewModel, finished: () => finished };
}

const sides = ({ battle }: TacticalState) => battle.sides.map(({ id }) => battle.fighters.filter(({ sideId }) => sideId === id));

describe("the trial battle", () => {
  it.each(TRIAL_BAND_SIZES)("fields %i armed fighters a side, as many kinds among them as there is room for", (size) => {
    const { state } = trial(size).battle;
    for (const side of sides(state)) expect(side).toHaveLength(size);
    for (const side of sides(state)) expect(new Set(side.map((fighter) => fighter.recruitId))).toEqual(new Set(KINDS.slice(0, size)));
    for (const weapons of Object.values(state.arms)) expect(weapons.length).toBeGreaterThan(0);
  });

  it.each(PLACES.map(({ id }) => id))("%s has buildings and more, and room for the biggest bands", (id) => {
    for (const seed of [1, 2, 3]) {
      const { battle } = trial(BIGGEST, seed, id);
      const { board } = battle.state.battle;
      expect(board.terrainId).toBe(id);
      const kinds = new Set(board.pieces.map(({ propId }) => LOOTING_HELL.battlefield?.props.find((prop) => prop.id === propId)?.kind));
      expect(kinds).toContain("building");
      expect(kinds.size).toBeGreaterThan(2);
      expect(battle.state.battle.fighters).toHaveLength(BIGGEST * 2);
    }
  });

  it("has a place far larger than any mission's, to walk about before anybody is met", () => {
    const { battle } = trial(TRIAL_BAND_SIZES[0], 3, "open-country");
    const { board } = battle.state.battle;
    const largest = Math.max(...(LOOTING_HELL.battlefield?.sizes ?? []).map((size) => size.along * size.across));
    expect(gridOf(board).cells.length).toBeGreaterThan(largest * 1.5);
    const [own = [], guards = []] = sides(battle.state);
    for (const one of own) for (const guard of guards) expect(Math.hypot(one.at.x - guard.at.x, one.at.z - guard.at.z)).toBeGreaterThan(20);
  });

  it("shows a picture of each place in each mood, and opens in the first unless the address asks for another", () => {
    const pictures = TRIAL_MOODS.flatMap(({ id }) => trialPlaces(id)).map(({ picture }) => picture);
    expect(new Set(pictures).size).toBe(PLACES.length * TRIAL_MOODS.length);
    for (const picture of pictures) expect(existsSync(join(PUBLIC, picture)), picture).toBe(true);
    const [first, second] = PLACES;
    expect(placeFrom(`?place=${second?.id}`).id).toBe(second?.id);
    for (const search of ["", "?place=nowhere"]) expect(placeFrom(search).id).toBe(first?.id);
  });

  it("opens in the mood the address asks for, else the one last chosen, else grimdark", () => {
    expect(moodFrom("?mood=bright", "grimdark")).toBe("bright");
    expect(moodFrom("?mood=cheerful", "bright")).toBe("bright");
    expect(moodFrom("", "cheerful")).toBe("grimdark");
    expect(moodFrom("", null)).toBe("grimdark");
  });

  it("fields dressed figures and all of hell's creatures, and nothing older, while its bands are small", () => {
    const { state } = trial(TRIAL_BAND_SIZES[0]).battle;
    const fielded = (sides(state)[0] ?? []).map((fighter) => fighter.recruitId);
    expect(fielded).toEqual(expect.arrayContaining(CREATURES));
    expect([...DRESSED_FIGHTERS, ...CREATURES]).toEqual(expect.arrayContaining(fielded));
  });

  it("draws in pixel art the figures sculpted for it, where there are any, and the script's elsewhere", () => {
    const sculpted = Object.keys(DRESSED_MODELS.sculpted);
    expect(sculpted.length).toBeGreaterThan(0);
    for (const kind of KINDS) expect(TRIAL_FIGURES.pixel(kind) === TRIAL_FIGURES.pixelByScript(kind), kind).toBe(!sculpted.includes(kind));
  });

  it("draws Mad Meg's band as sculpted anew in the look for that, what they hold too, in the same hands, and everybody else as pixel art does", () => {
    const heldBy = ({ held }: FighterFigure) => held.map((thing) => ({ ...thing, model: thing.model.split("/").at(-1) }));
    const band = LOOTING_HELL.warbandTypes.find(({ id }) => id === "mad-megs-mob")!.recruits.map(({ figure }) => figure!);
    expect(band.length).toBeGreaterThan(0);
    for (const kind of [...KINDS, ...band]) {
      const [anew, before] = [TRIAL_FIGURES.clear(kind)!, TRIAL_FIGURES.pixel(kind)!];
      expect(anew.body !== before.body, kind).toBe(band.includes(kind));
      expect(heldBy(anew), kind).toEqual(heldBy(before));
      for (const [index, { model }] of anew.held.entries()) expect(model !== before.held[index]!.model, kind).toBe(band.includes(kind));
    }
  });

  it("offers another fight, not a camp, once it is over", () => {
    const { battle, last, finished } = trial(TRIAL_BAND_SIZES[0]);
    battle.handle({ type: "retreat" });
    battle.frame(FRAME);
    expect(last().banner?.leave.label).toBe("Fight again");
    battle.handle({ type: "leave" });
    expect(finished()).toBe(1);
  });

  it("takes its size from the address, if a side may bring that many", () => {
    for (const size of [1, 7, 20, 50]) expect(bandSizeFrom(`?fighters=${size}`)).toBe(size);
    for (const search of ["", "?fighters=0", "?fighters=7.5", "?fighters=many", "?fighters=2000"]) expect(bandSizeFrom(search)).toBe(TRIAL_BAND_SIZES[0]);
  });

  it("draws the hex battle's looks with the figures made for each, opening in ordinary 3D", () => {
    const { bright: looks, grimdark } = trialLooks({ read, modelUrl: () => null }, openingOnBand(1280, 800));
    expect(looks.map((look) => look.id)).toEqual([FIRST_TRIAL_LOOK, "pixel-2", "pixel-3", "drawn", "pixel-3-old-figures", "pixel-2-new"]);
    const others: Readonly<Record<string, TrialFigures>> = { [FIRST_TRIAL_LOOK]: TRIAL_FIGURES.smooth, drawn: TRIAL_FIGURES.drawn, "pixel-3-old-figures": TRIAL_FIGURES.pixelByScript, "pixel-2-new": TRIAL_FIGURES.clear };
    for (const look of looks) {
      expect(existsSync(join(PUBLIC, look.picture as string)), look.id).toBe(true);
      for (const recruitId of KINDS) expect(look.figureOf({ fighter: fighterOf("a", "south", { recruitId }), warbandTypeId: "trial-band", figure: recruitId, look: null, fitOf: () => null })).toBe((others[look.id] ?? TRIAL_FIGURES.pixel)(recruitId));
    }
    // The same looks in both moods, but for the ground and the light.
    expect(grimdark.map(({ id }) => id)).toEqual(looks.map(({ id }) => id));
    const board = boardOf({ soil: "grass" });
    for (const look of looks) expect(look.boardAs?.(board) ?? board, look.id).toBe(board);
    for (const look of grimdark) expect(look.boardAs?.(board).soil, look.id).not.toBe(board.soil);
    for (const figures of Object.values(TRIAL_FIGURES)) {
      for (const recruitId of KINDS) expect(figures(recruitId)).not.toBeNull();
      expect(figures("nobody")).toBeNull();
    }
  });

  it("has somebody stand in, in every look, for a fighter whose type was deleted since they were hired", () => {
    const { bright, grimdark } = trialLooks({ read, modelUrl: () => null }, openingOnBand(1280, 800));
    for (const look of [...bright, ...grimdark]) {
      const figure = look.figureOf({ fighter: fighterOf("a", "south", { recruitId: "deleted-since" }), warbandTypeId: "mad-megs-mob", figure: null, look: null, fitOf: () => null });
      expect(existsSync(join(PUBLIC, figure?.body ?? "nobody")), look.id).toBe(true);
    }
  });

  it("draws skeletons that splinter where the others bleed", () => {
    for (const figures of Object.values(TRIAL_FIGURES)) {
      for (const recruitId of KINDS) expect(figures(recruitId)?.spills?.wet ?? true, recruitId).toBe(!recruitId.includes("skeleton"));
    }
  });
});

describe.each([["ordinary 3D", TRIAL_FIGURES.smooth], ["pixel art", TRIAL_FIGURES.pixel], ["pixel art clearer from near", TRIAL_FIGURES.clear], ["pixel art by script", TRIAL_FIGURES.pixelByScript], ["the look with drawings", TRIAL_FIGURES.drawn]] as const)("the figures on trial made for %s", (_look, figureOf) => {
  let engine: NullEngine;
  let scene: Scene;
  let library: ModelLibrary;
  let crowd: FighterCrowd;

  beforeAll(() => {
    engine = new NullEngine();
    scene = new Scene(engine);
    library = new ModelLibrary(scene, read);
    crowd = new FighterCrowd(scene, library);
  });

  afterAll(() => {
    crowd.dispose();
    scene.dispose();
    engine.dispose();
  });

  /** A figure's body, made ready when its own test asks for it: all of them at once take longer than a slow machine may. */
  async function bodyOf(kind: string) {
    const fighter = fighterOf(kind, "south", { recruitId: kind, at: SPOT });
    const made = async () => {
      crowd.draw([fighter], ({ recruitId }) => figureOf(recruitId), 0);
      await crowd.settled();
    };
    await made();
    // What it holds is asked for once its body is there.
    await made();
    return crowd.bakedBodies().find((body) => body.url === figureOf(kind)?.body);
  }

  /** The corners of what a figure strikes with, in its striking bone's own axes. */
  async function strikingPoints({ held }: FighterFigure): Promise<readonly Vector3[]> {
    const weapon = held.find(({ bone }) => bone === STRIKES);
    if (!weapon) return [Vector3.Zero()];
    const { corners, length } = heldModelOf(await library.get(weapon.model), () => {});
    return corners.map((corner) => Vector3.TransformCoordinates(corner, fitMatrix(weapon, length)));
  }

  it.each(EVERYONE)("%s has every mesh it shows, and every move the battle plays", async (kind) => {
    const body = (await bodyOf(kind))!;
    const { show, marks = {} } = figureOf(kind)!;
    // Beside what it shows, only what it would with an injury for good.
    expect(new Set(body.parts.map((part) => part.name))).toEqual(new Set([...show, ...Object.values(marks).flatMap(({ adds }) => adds)]));
    for (const clip of PLAYED) expect(body.clips.has(clip), clip).toBe(true);
    for (const { bone } of figureOf(kind)!.held) expect(body.sockets.has(bone), bone).toBe(true);
  });

  it.each(EVERYONE)("%s holds things a hand can hold, and nothing left over from their making", async (kind) => {
    for (const { model } of figureOf(kind)!.held) {
      const { corners } = heldModelOf(await library.get(model), () => {});
      const sizes = (["x", "y", "z"] as const).map((axis) => Math.max(...corners.map((corner) => corner[axis])) - Math.min(...corners.map((corner) => corner[axis])));
      const [, breadth] = sizes.sort((a, b) => b - a);
      expect(breadth, model).toBeLessThan(WIDEST_HELD);
    }
  });

  it.each(EVERYONE)("%s reaches the enemy beside it as the battle lands its blow, never coming out behind", async (kind) => {
    const figure = figureOf(kind) as FighterFigure;
    const fighter = fighterOf(kind, "south", { recruitId: kind, at: SPOT });
    const strikes = (await bodyOf(kind))!.sockets.get(STRIKES)!;
    const points = await strikingPoints(figure);
    const distance = nextDistance();
    let time = 10;
    const reached: { readonly landed: boolean; readonly z: number }[] = [];
    const { landsAfter, endsAfter } = USUAL_STRIKE;
    const striking = swinging(fighter, { ...fighter, id: "target", at: { x: SPOT.x, z: SPOT.z + distance } }, time, USUAL_STRIKE);
    const landsAt = time + landsAfter;
    for (const ends = time + endsAfter; time < ends; time += FRAME) {
      crowd.draw([striking], () => figure, time);
      const pose = crowd.poseOf(kind, figure)!;
      const place = Matrix.FromArray(strikes, pose.row * 16);
      const seen = points.map((point) => Vector3.TransformCoordinates(point, place)).filter(({ y }) => y > 0);
      reached.push({ landed: time >= landsAt, z: pose.position.z - SPOT.z + Math.max(...seen.map(({ z }) => z)) });
    }
    const furthest = Math.max(...reached.map(({ z }) => z));
    expect(reached.find(({ landed }) => landed)!.z).toBeGreaterThan(furthest - ARRIVED);
    expect(furthest).toBeGreaterThan(distance - LANDS);
    expect(furthest).toBeLessThan(distance + HALF_A_BODY);
  });
});

/** How far apart two fighters on neighbouring hexes stand, in metres. */
function nextDistance(): number {
  const space = new HexSpace(boardOf());
  const cell = space.cells.find((each) => space.neighbours(each).length === 6)!;
  const [next] = space.neighbours(cell);
  return Math.hypot(next!.x - cell.x, next!.z - cell.z);
}
