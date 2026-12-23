// @vitest-environment jsdom
import { InternalTexture, InternalTextureSource, NullEngine } from "@babylonjs/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Point } from "../../../../src/domain/battle/point";
import { stillAir } from "../../../../src/presentation/battle/babylon/atmosphere/boardAtmosphere";
import { BattleStage } from "../../../../src/presentation/battle/babylon/battleStage";
import { deathClipsOnly } from "../../../../src/presentation/battle/babylon/fallShow";
import { FlatSurfaces } from "../../../../src/presentation/battle/babylon/flatSurfaces";
import { PixelStage } from "../../../../src/presentation/battle/babylon/pixel/pixelStage";
import { SightKeeper } from "../../../../src/presentation/battle/boardSight";
import type { BoardStage, StageFrame } from "../../../../src/presentation/battle/boardStage";
import { openingOnBand } from "../../../../src/presentation/battle/tactics/openingView";
import { battleOf, boardOf } from "../../support/battleFixtures";

const WIDTH = 1200;
const HEIGHT = 900;
const PIXEL = 3;
/** Near the middle of the picture, in pixels: there the 3D look's perspective hardly shows, as the pixel looks have none. */
const NEAR = 30;
const STATE = battleOf([], { board: boardOf() });
const FRAME: StageFrame = { state: STATE, chosen: new Set(), props: [], sideIndex: () => 0, figureOf: () => null };
const NO_FILES = () => Promise.reject(new Error("no such file"));

let engine: NullEngine;

beforeEach(() => {
  engine = new NullEngine({ renderWidth: WIDTH, renderHeight: HEIGHT, textureSize: 512, deterministicLockstep: false, lockstepMaxSteps: 1 });
  const canvas = document.createElement("canvas");
  engine.getRenderingCanvas = () => canvas;
  // The null engine has no depth textures of its own.
  engine.createDepthStencilTexture = () => new InternalTexture(engine, InternalTextureSource.DepthStencil);
});

afterEach(() => engine.dispose());

type Look = (sights: SightKeeper) => BoardStage;
const smooth: Look = (sights) => new BattleStage(engine, NO_FILES, () => null, { surfaces: (scene) => new FlatSurfaces(scene), falls: deathClipsOnly, atmosphere: stillAir, sights });
const pixels: Look = (sights) => new PixelStage(engine, NO_FILES, () => null, PIXEL, sights);

/** The board drawn once in a look, its camera moved by `move`, then drawn again. */
function shown(look: Look, sights: SightKeeper, move: (stage: BoardStage) => void = () => {}): BoardStage {
  const stage = look(sights);
  draw(stage);
  move(stage);
  draw(stage);
  return stage;
}

function draw(stage: BoardStage): void {
  stage.draw(FRAME);
  stage.render();
}

/** The ground seen in the middle of the picture, a little to its right and a little above: together, where the camera aims, how it is turned and tilted, and how near it is. */
function view(stage: BoardStage): readonly Point[] {
  return [[0, 0], [NEAR, 0], [0, -NEAR]].map(([right, down]) => stage.groundPoint(WIDTH / 2 + (right as number), HEIGHT / 2 + (down as number), WIDTH, HEIGHT) as Point);
}

const apart = (one: Point, other: Point) => Math.hypot(one.x - other.x, one.z - other.z);

/** Two views are the same when each spot lies within an art pixel of itself, as one covers the ground up the picture: the pixel looks move their camera by whole ones. */
function expectSameView(one: readonly Point[], other: readonly Point[]): void {
  const artPixel = (apart(one[0]!, one[2]!) / NEAR) * PIXEL;
  one.forEach((spot, index) => expect(apart(spot, other[index]!)).toBeLessThan(artPixel));
}

/** Shows the board in one look, moves its camera, and then shows it in the other look and in the first again; gives what each showed. */
function views(first: Look, second: Look, move: (stage: BoardStage) => void): readonly (readonly Point[])[] {
  const sights = new SightKeeper();
  const looks: readonly [Look, (stage: BoardStage) => void][] = [[first, move], [second, () => {}], [first, () => {}]];
  return looks.map(([look, by]) => {
    const stage = shown(look, sights, by);
    const seen = view(stage);
    stage.dispose();
    return seen;
  });
}

describe("changing how a board is drawn", () => {
  const moved = (stage: BoardStage) => {
    stage.pan(2, 1);
    stage.turn(0.7);
    stage.zoom(0.4);
  };

  it("keeps the camera's aim, turn, tilt and nearness between 3D and pixels, and back", () => {
    for (const [first, second] of [[smooth, pixels], [pixels, smooth]] as const) {
      const [left, taken, back] = views(first, second, moved) as [readonly Point[], readonly Point[], readonly Point[]];
      expectSameView(left, taken);
      expectSameView(left, back);
    }
  });

  it("keeps the view even as near and as far as a look goes", () => {
    for (const [first, second] of [[smooth, pixels], [pixels, smooth]] as const) {
      for (const zoom of [100, -100]) {
        const [left, taken, back] = views(first, second, (stage) => stage.zoom(zoom)) as [readonly Point[], readonly Point[], readonly Point[]];
        expectSameView(left, taken);
        expectSameView(left, back);
      }
    }
  });

  it("opens every look on the same view, where one is given, and moves it alike", () => {
    for (const move of [() => {}, moved]) {
      const [one, other] = [smooth, pixels].map((look) => {
        const stage = shown(look, new SightKeeper(openingOnBand(WIDTH, HEIGHT)), move);
        const seen = view(stage);
        stage.dispose();
        return seen;
      });
      expectSameView(one!, other!);
    }
  });
});
