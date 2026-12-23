import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { NullEngine, Scene } from "@babylonjs/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { TacticalViewModel } from "../../../src/application/battle/tactics/tacticalModel";
import { bandSizeFrom, composeTrial, FIRST_TRIAL_LOOK, placeFrom, TRIAL_BAND_SIZES, TRIAL_PLACES, trialLooks } from "../../../src/composition/composeTrial";
import { SeededRandom } from "../../../src/infrastructure/random/seededRandom";
import { FighterCrowd } from "../../../src/presentation/battle/babylon/fighterCrowd";
import { ModelLibrary } from "../../../src/presentation/battle/babylon/modelLibrary";
import type { FighterFigure } from "../../../src/presentation/battle/fighterFigure";
import { openingOnBand } from "../../../src/presentation/battle/tactics/openingView";
import { trialFigureOf } from "../../../src/presentation/battle/trialFigure";
import { HexSpace } from "../../../src/rules/battle/hexSpace";
import { STEP_BY_STEP } from "../../../src/rules/battle/tactics/stepByStepPlayback";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { TRIAL_BANDS } from "../../../src/themes/trialBattle/trialBands";
import { boardOf, fighterOf } from "../support/battleFixtures";

const PUBLIC = join(import.meta.dirname, "../../../public");
const read = (url: string) => Promise.resolve(new Uint8Array(readFileSync(join(PUBLIC, url))));
const BIGGEST = Math.max(...TRIAL_BAND_SIZES);
const KINDS = [...new Set(TRIAL_BANDS.flatMap((band) => band.recruits.map((recruit) => recruit.id)))];
const PLAYED = ["idle", "walk", "attack", "death"];
/** The bone at the tip of what a figure strikes with. */
const TIP = "socket_hand_r";
/** How near its target's middle a blow must come to be seen to land, and how far past it would come out behind, in metres. */
const LANDS = 0.4;
const HALF_A_BODY = 0.2;
const FRAME = 1 / 30;
const SPOT = { x: 10, z: 10 };

function trial(fightersASide: number, seed = 3, place = "") {
  const shown: TacticalViewModel[] = [];
  let finished = 0;
  const { battle } = composeTrial({ fightersASide, place: placeFrom(`?place=${place}`), view: { show: (model) => shown.push(model) }, random: new SeededRandom(seed), finish: () => (finished += 1) });
  battle.start();
  return { battle, last: () => shown.at(-1) as TacticalViewModel, finished: () => finished };
}

describe("the trial battle", () => {
  it.each(TRIAL_BAND_SIZES)("fields %i armed fighters a side, every kind among them", (size) => {
    const { state } = trial(size).battle;
    expect(state.reserve).toHaveLength(size);
    expect(state.battle.fighters).toHaveLength(size);
    for (const side of [state.reserve, state.battle.fighters]) expect(new Set(side.map((fighter) => fighter.recruitId))).toEqual(new Set(KINDS));
    for (const weapons of Object.values(state.arms)) expect(weapons.length).toBeGreaterThan(0);
  });

  it.each(TRIAL_PLACES.map(({ id }) => id))("%s has buildings and more, and room for the biggest bands", (id) => {
    for (const seed of [1, 2, 3]) {
      const { battle } = trial(BIGGEST, seed, id);
      const { board } = battle.state.battle;
      expect(board.terrainId).toBe(id);
      const kinds = new Set(board.pieces.map(({ propId }) => LOOTING_HELL.battlefield?.props.find((prop) => prop.id === propId)?.kind));
      expect(kinds).toContain("building");
      expect(kinds.size).toBeGreaterThan(2);
      battle.handle({ type: "placeRest" });
      expect(battle.state.reserve).toHaveLength(0);
      expect(battle.state.battle.fighters).toHaveLength(BIGGEST * 2);
    }
  });

  it("shows a picture of each place, and opens in the first unless the address asks for another", () => {
    for (const { picture } of TRIAL_PLACES) expect(existsSync(join(PUBLIC, picture)), picture).toBe(true);
    const [first, second] = TRIAL_PLACES;
    expect(placeFrom(`?place=${second?.id}`).id).toBe(second?.id);
    for (const search of ["", "?place=nowhere"]) expect(placeFrom(search).id).toBe(first?.id);
  });

  it("offers another fight, not a camp, once it is over", () => {
    const { battle, last, finished } = trial(6);
    battle.handle({ type: "placeRest" });
    battle.handle({ type: "startBattle" });
    battle.handle({ type: "retreat" });
    battle.frame(FRAME);
    expect(last().banner?.leave.label).toBe("Fight again");
    battle.handle({ type: "leave" });
    expect(finished()).toBe(1);
  });

  it("takes its size from the address, if it is one on offer", () => {
    expect(bandSizeFrom("?fighters=20")).toBe(20);
    for (const search of ["", "?fighters=7", "?fighters=many", "?fighters=2000"]) expect(bandSizeFrom(search)).toBe(6);
  });

  it("draws the same figures in every look of the hex battle, opening in ordinary 3D", () => {
    const looks = trialLooks({ read, modelUrl: () => null, settings: { read: () => null, write: () => {} } }, openingOnBand(1280, 800));
    expect(looks.map((look) => look.id)).toEqual(expect.arrayContaining([FIRST_TRIAL_LOOK, "pixel-3", "pixel-3-perspective"]));
    for (const look of looks) {
      for (const recruitId of KINDS) expect(look.figureOf({ fighter: fighterOf("a", "south", { recruitId }), warbandTypeId: "trial-band", look: null, fitOf: () => null })).toEqual(trialFigureOf(recruitId));
    }
    expect(trialFigureOf("nobody")).toBeNull();
  });
});

describe("the figures on trial", () => {
  let engine: NullEngine;
  let scene: Scene;
  let crowd: FighterCrowd;

  beforeAll(async () => {
    engine = new NullEngine();
    scene = new Scene(engine);
    crowd = new FighterCrowd(scene, new ModelLibrary(scene, read));
    crowd.draw(KINDS.map((recruitId) => fighterOf(recruitId, "south", { recruitId, at: SPOT })), (fighter) => trialFigureOf(fighter.recruitId), 0);
    await crowd.settled();
  });

  afterAll(() => {
    crowd.dispose();
    scene.dispose();
    engine.dispose();
  });

  const bodyOf = (kind: string) => crowd.bakedBodies().find((body) => body.url === trialFigureOf(kind)?.body);

  it.each(KINDS)("%s has every mesh it shows, and every move the battle plays", (kind) => {
    const body = bodyOf(kind)!;
    expect(body.parts.map((part) => part.name).sort()).toEqual([...trialFigureOf(kind)!.show].sort());
    for (const clip of PLAYED) expect(body.clips.has(clip), clip).toBe(true);
  });

  it.each(KINDS)("%s strikes the enemy beside it, never coming out behind", (kind) => {
    const figure = trialFigureOf(kind) as FighterFigure;
    const fighter = fighterOf(kind, "south", { recruitId: kind, at: SPOT });
    const tips = bodyOf(kind)!.sockets.get(TIP)!;
    const distance = nextDistance();
    let time = 10;
    let furthest = 0;
    for (let left = STEP_BY_STEP.strikeSeconds; left > 0; left -= FRAME) {
      time += FRAME;
      crowd.draw([{ ...fighter, facing: { x: 0, z: distance }, activity: "striking", recovery: left }], () => figure, time);
      const pose = crowd.poseOf(kind, figure)!;
      // A matrix's 15th number is how far ahead it is.
      furthest = Math.max(furthest, pose.position.z - SPOT.z + tips[pose.row * 16 + 14]!);
    }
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
