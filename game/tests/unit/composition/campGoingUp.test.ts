import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NullEngine, Scene, Vector3 } from "@babylonjs/core";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { ModelLibrary } from "../../../src/presentation/battle/babylon/modelLibrary";
import type { CampStage } from "../../../src/presentation/camp/babylon/campStage";
import { COMING_IN } from "../../../src/presentation/camp/road/campView";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { building, fighter, YET_TO_FIGHT } from "../presentation/camp/campFixtures";
import { campStageOf } from "../support/campStages";

const PUBLIC = join(import.meta.dirname, "../../../public");
/** More than a gathering has seats for, so that somebody is in every place there is, and so many of them hurt. */
const [BAND, HURT] = [30, 4];
const ASPECT = 16 / 9;
/** Long enough to be wherever they are bound. */
const [FRAMES, A_WHILE] = [12, 1];
/** How high over the ground somebody's chest is, in metres. */
const CHEST = 1.2;
/** Notches of a wheel to come up to anybody, and after how many of them they are in the picture for good, wherever in the camp they were pointed at. */
const NOTCHES = { all: 14, seen: 4 } as const;
/** From the near end of the camp up to the gate, by drags of the ground of so many pixels, in a picture so high. */
const UP_THE_ROAD = { drags: 14, pixels: 200, height: 633 } as const;
/** Come up to, somebody is no further off than this, in metres: near enough to see their face. */
const NEAR = 5;
const MIDDLE = { right: 0, up: -0.2 } as const;

describe.each(LOOTING_HELL.warbandTypes)("going up to things in $id's camp", ({ id, recruits }) => {
  let engine: NullEngine;
  let stage: CampStage;

  beforeAll(() => {
    engine = new NullEngine();
    const scene = new Scene(engine);
    const library = new ModelLibrary(scene, (url) => Promise.resolve(new Uint8Array(readFileSync(join(PUBLIC, url)))));
    const camp = campStageOf(id, scene, library);
    stage = camp.stage;
    const buildings = camp.improvements.map(({ id: buildingId, levels }) => building(buildingId, levels.length));
    const band = Array.from({ length: BAND }, (_, index) => fighter(`f${index}`, { recruitId: recruits[index % recruits.length]!.id, leader: index === 0, recovering: index > 0 && index <= HURT }));
    stage.build(buildings);
    stage.settle({ buildings, band, dead: [], lastBattle: YET_TO_FIGHT, missions: [], selected: null }, false);
    stage.bury(camp.look);
  });
  afterAll(() => {
    engine.dispose();
  });
  beforeEach(async () => {
    await expect.poll(() => {
      stage.update(0, ASPECT, true);
      return !stage.loading && stage.band.poses.length >= BAND;
    }).toBe(true);
    stage.camera.goTo(COMING_IN);
    arrive();
  });

  const arrive = () => {
    for (let frame = 0; frame < FRAMES; frame++) stage.camera.update(A_WHILE, ASPECT);
  };
  const angle = () => stage.camera.camera.rotation.x;
  /** Everybody in the camp, by where their chest is. */
  const everybody = () =>
    stage.band.poses.map(({ id: who, placement }) => {
      const { x, z } = placement.getTranslation();
      return { who, chest: new Vector3(x, stage.plan.heightAt({ x, z }) + CHEST, z) };
    });
  const isInPicture = (spot: Vector3) => {
    const { camera } = stage.camera;
    const { x, y } = Vector3.TransformCoordinates(spot, camera.getViewMatrix(true).multiply(camera.getProjectionMatrix(true)));
    return Math.max(Math.abs(x), Math.abs(y)) < 1;
  };

  it("looks down as far all the way up the road, from afar and from near, and rises with the ground", () => {
    for (const nearer of [0, 6]) {
      stage.camera.goTo(COMING_IN);
      stage.camera.nearer(nearer, null);
      arrive();
      const [least, heights] = [angle(), [stage.camera.camera.position.y]];
      expect(least).toBeCloseTo(COMING_IN.tilt);
      for (let drag = 0; drag < UP_THE_ROAD.drags; drag++) {
        stage.camera.drag(0, UP_THE_ROAD.pixels, MIDDLE, UP_THE_ROAD.height);
        arrive();
        expect(angle()).toBeCloseTo(least);
        heights.push(stage.camera.camera.position.y);
      }
      expect(heights.at(-1)).toBeGreaterThan(heights[0]! + 8);
    }
  });

  it("comes up to everybody by the wheel with the same look down, never losing them behind something it has to rise over", () => {
    const lost = everybody().flatMap(({ who, chest }) => {
      stage.camera.goTo(COMING_IN);
      const notches = Array.from({ length: NOTCHES.all }, (_, index) => index + 1).filter((notch) => {
        stage.camera.nearer(1, chest);
        arrive();
        return Math.abs(angle() - COMING_IN.tilt) > 0.001 || (notch > NOTCHES.seen && !isInPicture(chest));
      });
      const { away } = stage.camera.bound;
      return notches.length > 0 || away > NEAR ? [`${who}: at notches ${notches.join(", ")}, ${away.toFixed(1)} m away at last`] : [];
    });
    expect(lost).toEqual([]);
  });

  it("walks to where whoever is asked for is in the picture, whatever stands before them", () => {
    const lost = everybody().filter(({ chest }) => {
      stage.camera.see(chest);
      arrive();
      return !isInPicture(chest);
    });
    expect(lost.map(({ who }) => who)).toEqual([]);
  });

  it("turns round somebody only as far as they are seen from, never up over a roof where they are lost", () => {
    const lost = everybody().filter(({ chest }) =>
      [-1, 1].some((side) => {
        stage.camera.goTo(COMING_IN);
        stage.camera.nearer(NOTCHES.all, chest);
        for (let step = 0; step < 20; step++) stage.camera.look(side * 0.06, 0);
        arrive();
        return !isInPicture(chest);
      })
    );
    expect(lost.map(({ who }) => who)).toEqual([]);
  });
});
