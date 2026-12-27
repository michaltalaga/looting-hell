import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NullEngine, Scene } from "@babylonjs/core";
import { expect, onTestFinished, vi } from "vitest";
import type { WarbandType } from "../../../src/domain/model/warband";
import { ModelLibrary } from "../../../src/presentation/battle/babylon/modelLibrary";
import { CampBand } from "../../../src/presentation/camp/babylon/campBand";
import type { CampSceneModel } from "../../../src/presentation/camp/campScene";
import { building, fighter, YET_TO_FIGHT } from "../presentation/camp/campFixtures";
import { campStageOf } from "./campStages";
import { CampWatch } from "./campWatch";
import { Marching } from "./marching";
import { DrawnBand } from "./solids";

const PUBLIC = join(import.meta.dirname, "../../../public");
const readModel = (url: string) => Promise.resolve(new Uint8Array(readFileSync(join(PUBLIC, url))));
/** So many are in the band, and so many of them are hurt where some are. */
export const BAND = 12;
export const HURT = 3;
/** How often everybody is looked at, in seconds, and how long they are given to get to their places, at most. */
const LOOK = 0.2;
const LONG = 120;
/** Whoever is this near to where they are bound, and moves no more, is there, in metres. */
const THERE = 0.5;
const ASPECT = 1;
/** All of them together go at least so far, in metres. */
export const GO_FAR = 50;

/** A warband's camp, where everybody is watched as they go about it: whoever goes through anybody or anything on the way, slides, or marches in step with somebody, is found. It is there for the test that asks for it. */
export function watchedCamp({ id: warbandId, recruits }: WarbandType) {
  const scene = new Scene(new NullEngine());
  const library = new ModelLibrary(scene, readModel);
  onTestFinished(() => {
    vi.restoreAllMocks();
    scene.getEngine().dispose();
  });
  const shown = vi.spyOn(CampBand.prototype, "show");
  const cast = () => shown.mock.lastCall![0];
  const { stage, plan, look, improvements } = campStageOf(warbandId, scene, library, false);
  const watch = new CampWatch(stage, plan, look, new DrawnBand(library));
  const marching = new Marching(1 / LOOK);
  const campWith = (hurt: number, level: number, lastBattle: CampSceneModel["lastBattle"] = YET_TO_FIGHT): CampSceneModel => ({
    buildings: improvements.map(({ id }) => building(id, level)),
    band: Array.from({ length: BAND }, (_, index) => fighter(`f${index}`, { recruitId: recruits[index % recruits.length]!.id, leader: index === 0, recovering: index > 0 && index <= hurt })),
    dead: [],
    lastBattle,
    missions: [],
    selected: null,
  });
  /** Has the camp be like that before the player's eyes, and watches everybody until they are where they belong. */
  const goOnTo = async (when: string, model: CampSceneModel, isLookedAt: boolean): Promise<void> => {
    stage.build(model.buildings);
    await expect.poll(() => {
      stage.update(0, ASPECT, true);
      return stage.loading;
    }).toBe(false);
    const bound = stage.settle(model, isLookedAt);
    await expect.poll(() => {
      stage.update(0, ASPECT, true);
      return !stage.loading && stage.band.poses.length === cast().length;
    }).toBe(true);
    await watch.takeIn(cast().map(({ figure }) => figure));
    const isEverybodyThere = () => [...bound].every(([id, { x, z }]) => stage.places.some(({ id: who, ground }) => who === id && Math.hypot(ground.x - x, ground.z - z) < THERE));
    let now = 0;
    for (; now < LONG && !(stage.walkers.length === 0 && isEverybodyThere()); now += LOOK) {
      // Moves they still lack are made ready meanwhile.
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
      stage.update(LOOK, ASPECT, true);
      watch.look(`${when}, after ${now.toFixed(1)} s`, cast(), stage.walkers.map(({ id }) => id));
      marching.look(stage.band, cast());
    }
    expect(isEverybodyThere(), when).toBe(true);
  };

  return { campWith, goOnTo, overlaps: watch.overlaps, slides: watch.slides, marching };
}
