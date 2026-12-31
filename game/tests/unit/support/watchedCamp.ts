import { expect, onTestFinished } from "vitest";
import type { WarbandType } from "../../../src/domain/model/warband";
import type { CampSceneModel } from "../../../src/presentation/camp/campScene";
import { bandOf, building, YET_TO_FIGHT } from "../presentation/camp/campFixtures";
import { arrived } from "./arrived";
import { campStageOf } from "./campStages";
import { CampWatch } from "./campWatch";
import { Marching } from "./marching";
import { sceneCamp } from "./sceneCamp";
import { sceneOfModels } from "./sceneOfModels";
import { DrawnBand } from "./solids";

/** So many are in the band, and so many of them are hurt where some are. */
export const BAND = 12;
export const HURT = 3;
/** How often everybody is looked at, in seconds (`LOOK=0.05` finds brushes that last too short for this), and how long they are given to get to their places, at most. */
const LOOK = Number(process.env["LOOK"] ?? 0.2);
const LONG = 120;
/** Whoever is this near to where they are bound, and moves no more, is there, in metres. */
const THERE = 0.5;
const ASPECT = 1;
/** All of them together go at least so far, in metres. */
export const GO_FAR = 50;

/** A warband's camp, where everybody is watched as they go about it: whoever goes through anybody or anything on the way, slides, or marches in step with somebody, is found. It is there for the test that asks for it. */
export function watchedCamp({ id: warbandId, recruits }: WarbandType) {
  const models = sceneOfModels(onTestFinished);
  const { stage, plan, look, improvements, whereabouts, cast, things, drawn } = campStageOf(warbandId, models, { still: () => false });
  const watch = new CampWatch({ stage, things }, plan, look, new DrawnBand(models.library));
  const marching = new Marching(1 / LOOK);
  const campWith = (hurt: number, level: number, lastBattle: CampSceneModel["lastBattle"] = YET_TO_FIGHT, about: Partial<CampSceneModel> = {}): CampSceneModel => sceneCamp({
    buildings: improvements.map(({ id }) => building(id, level)),
    band: bandOf(recruits, BAND, hurt),
    lastBattle,
    ...about,
  });
  /** Lets the time between two looks go by, and looks at whoever is on their way then. */
  const goOn = async (when: string): Promise<void> => {
    // Moves they still lack are made ready meanwhile.
    await arrived(models.library);
    stage.update(LOOK, ASPECT, true);
    watch.look(when, cast(), stage.walkers.map(({ id }) => id));
    marching.look(stage.band, cast());
  };
  /** Has the camp be like that before the player's eyes, and watches everybody until they have come to where they belong; those who go round several places have gone on from there by then. */
  const goOnTo = async (when: string, model: CampSceneModel, isLookedAt: boolean): Promise<void> => {
    stage.build(model.buildings);
    await expect.poll(async () => {
      await arrived(models.library);
      stage.update(0, ASPECT, true);
      return stage.loading;
    }).toBe(false);
    const bound = stage.settle(model, isLookedAt);
    await drawn();
    await watch.takeIn(cast().map(({ figure }) => figure));
    const toCome = new Map(bound);
    const isEverybodyThere = () => {
      for (const { id, ground } of stage.places) if (Math.hypot(ground.x - (toCome.get(id)?.x ?? Infinity), ground.z - (toCome.get(id)?.z ?? Infinity)) < THERE) toCome.delete(id);
      return toCome.size === 0 && stage.walkers.every(({ id }) => whereabouts.rounds.has(id));
    };
    let now = 0;
    for (; now < LONG && !isEverybodyThere(); now += LOOK) await goOn(`${when}, after ${now.toFixed(1)} s`);
    expect(isEverybodyThere(), when).toBe(true);
  };

  /** Has everybody who goes round several places go on to their next one, all at the same time, but for those on their way there already, so many times, and watches them. */
  const goRound = async (when: string, model: CampSceneModel, times: number): Promise<void> => {
    for (let time = 1; time <= times; time += 1) {
      const onTheirWay = new Set(stage.walkers.map(({ id }) => id));
      for (const [id, at] of whereabouts.rounds) if (!onTheirWay.has(id)) whereabouts.rounds.set(id, at + 1);
      await goOnTo(`${when}, place ${time}`, model, true);
    }
  };

  /** Has it go on until something has happened. */
  const goOnUntil = async (when: string, hasHappened: () => boolean): Promise<void> => {
    for (let now = 0; now < LONG && !hasHappened(); now += LOOK) await goOn(`${when}, after ${now.toFixed(1)} s`);
    expect(hasHappened(), when).toBe(true);
  };

  return { stage, whereabouts, campWith, goOnTo, goOnUntil, goRound, overlaps: watch.overlaps, slides: watch.slides, marching };
}
