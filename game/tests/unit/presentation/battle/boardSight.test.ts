// @vitest-environment jsdom
import { InternalTexture, InternalTextureSource, NullEngine } from "@babylonjs/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Point } from "../../../../src/domain/battle/point";
import { stillAir } from "../../../../src/presentation/battle/babylon/atmosphere/boardAtmosphere";
import { BattleStage } from "../../../../src/presentation/battle/babylon/battleStage";
import { slabGround } from "../../../../src/presentation/battle/babylon/slabGround";
import { HexSpace } from "../../../../src/rules/battle/hexSpace";
import { FlatSurfaces } from "../../../../src/presentation/battle/babylon/flatSurfaces";
import type { PixelLens } from "../../../../src/presentation/battle/babylon/pixel/pixelLens";
import { FLAT, PERSPECTIVE } from "../../../../src/presentation/battle/babylon/pixel/pixelLens";
import { PixelStage } from "../../../../src/presentation/battle/babylon/pixel/pixelStage";
import { SightKeeper } from "../../../../src/presentation/battle/boardSight";
import type { BoardStage, StageFrame } from "../../../../src/presentation/battle/boardStage";
import { grimBoard } from "../../../../src/presentation/battle/grimBoard";
import { openingOnBand } from "../../../../src/presentation/battle/tactics/openingView";
import { battleOf, boardOf } from "../../support/battleFixtures";

const WIDTH = 1200;
const HEIGHT = 900;
const PIXEL = 3;
/** Near the middle of the picture, in pixels: there perspective hardly shows, so looks with and without it agree. */
const NEAR = 30;
/** Near the picture's corners, in pixels. */
const CORNERS = [[60, 60], [WIDTH - 60, 60], [60, HEIGHT - 60], [WIDTH - 60, HEIGHT - 60]] as const;
/** How many art pixels a view may be off by: its camera stands on a whole one, and its picture is a part of one larger. */
const ART_PIXELS_OFF = 2;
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
const smooth: Look = (sights) => new BattleStage(engine, NO_FILES, () => null, { surfaces: (scene) => new FlatSurfaces(scene), ground: slabGround((board) => new HexSpace(board)), atmosphere: stillAir, sights });
const pixelsThrough = (lens: PixelLens): Look => (sights) => new PixelStage(engine, NO_FILES, () => null, { pixelSize: PIXEL, lens }, sights);
const pixels = pixelsThrough(FLAT);
const pixelsInPerspective = pixelsThrough(PERSPECTIVE);
/** Every change between two looks that see differently. */
const CHANGES = [[smooth, pixels], [pixels, smooth], [smooth, pixelsInPerspective], [pixelsInPerspective, pixels]] as const;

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
    for (const [first, second] of CHANGES) {
      const [left, taken, back] = views(first, second, moved) as [readonly Point[], readonly Point[], readonly Point[]];
      expectSameView(left, taken);
      expectSameView(left, back);
    }
  });

  it("keeps the view even as near and as far as a look goes", () => {
    for (const [first, second] of CHANGES) {
      for (const zoom of [100, -100]) {
        const [left, taken, back] = views(first, second, (stage) => stage.zoom(zoom)) as [readonly Point[], readonly Point[], readonly Point[]];
        expectSameView(left, taken);
        expectSameView(left, back);
      }
    }
  });

  it("keeps the view of a board shown on other ground and in another light, and opens another battle's anew", () => {
    const sights = new SightKeeper();
    const board = boardOf();
    const sight = openingOnBand(WIDTH, HEIGHT)(board);
    sights.keep(board, sight);
    expect(sights.of(grimBoard(board))).toBe(sight);
    expect(sights.of(boardOf())).toBeNull();
  });

  it("opens every look on the same view, where one is given, and moves it alike", () => {
    for (const move of [() => {}, moved]) {
      const [one, ...others] = [smooth, pixels, pixelsInPerspective].map((look) => {
        const stage = shown(look, new SightKeeper(openingOnBand(WIDTH, HEIGHT)), move);
        const seen = view(stage);
        stage.dispose();
        return seen;
      });
      for (const other of others) expectSameView(one!, other);
    }
  });

  it("looks at a board as it is told to, the same in every look, and says so", () => {
    const asked = { aim: { x: 12, z: 9 }, yaw: -1.2, pitch: 0.5, metresHigh: 20 };
    const seen = [smooth, pixels, pixelsInPerspective].map((look) => {
      const stage = look(new SightKeeper());
      expect(stage.sight).toBeNull();
      draw(stage);
      stage.lookFrom(asked);
      draw(stage);
      const { aim, yaw, pitch, metresHigh } = stage.sight!;
      expect(apart(aim, asked.aim)).toBeLessThan(0.001);
      expect([yaw, pitch, metresHigh].map((value) => value.toFixed(3))).toEqual([asked.yaw, asked.pitch, asked.metresHigh].map((value) => value.toFixed(3)));
      const ground = view(stage);
      stage.dispose();
      return ground;
    });
    expectSameView(seen[0]!, seen[1]!);
    expectSameView(seen[0]!, seen[2]!);
  });

  it("shows the same ground right up to the picture's corners where both looks have perspective, and not where one has none", () => {
    const sights = new SightKeeper();
    const seen = [smooth, pixelsInPerspective, pixels].map((look) => {
      // Near enough for the board to fill the picture.
      const stage = shown(look, sights, (made) => made.zoom(100));
      const ground = CORNERS.map(([x, y]) => stage.groundPoint(x, y, WIDTH, HEIGHT) as Point);
      // What an art pixel covers there: as far as the two may differ, since pixels move by whole ones.
      const covered = CORNERS.map(([x, y], index) => apart(ground[index]!, stage.groundPoint(x, y + ART_PIXELS_OFF * PIXEL, WIDTH, HEIGHT) as Point));
      stage.dispose();
      return { ground, covered };
    });
    const [inThree, inPerspective, flat] = seen as [(typeof seen)[number], (typeof seen)[number], (typeof seen)[number]];
    CORNERS.forEach((_, index) => {
      expect(apart(inThree.ground[index]!, inPerspective.ground[index]!)).toBeLessThan(inThree.covered[index]!);
      expect(apart(inThree.ground[index]!, flat.ground[index]!)).toBeGreaterThan(inThree.covered[index]!);
    });
  });
});
