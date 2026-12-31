import { NullEngine, Scene } from "@babylonjs/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { hexGridOf } from "../../../../../src/composition/battlefieldProviders";
import type { Point } from "../../../../../src/domain/battle/point";
import { engineVector } from "../../../../../src/presentation/battle/babylon/engineSpace";
import { PixelCamera } from "../../../../../src/presentation/battle/babylon/pixel/pixelCamera";
import { eyeColumns, eyeParts, shareSeen } from "../../../../../src/presentation/battle/babylon/pixel/pixelEyes";
import type { PixelLens } from "../../../../../src/presentation/battle/babylon/pixel/pixelLens";
import { FLAT, PERSPECTIVE, perspectiveFrom } from "../../../../../src/presentation/battle/babylon/pixel/pixelLens";
import { PixelLight, sunFor } from "../../../../../src/presentation/battle/babylon/pixel/pixelLight";
import { pointsAcross } from "../../../../../src/presentation/battle/babylon/pixel/pixelPicture";
import { PixelTile, SHINING, TILE_SIZE } from "../../../../../src/presentation/battle/babylon/pixel/pixelTile";
import { CLIFF_TILES, COVER_TILES, SURFACE_TILES } from "../../../../../src/presentation/battle/babylon/pixel/pixelTiles";
import type { LatticeCell } from "../../../../../src/presentation/battle/ground/cellLattice";
import { keyOf, latticeOf, patchOf } from "../../../../../src/presentation/battle/ground/cellLattice";
import { coverOf, COVERS } from "../../../../../src/presentation/battle/ground/groundCover";
import { spotIn } from "../../../../../src/presentation/space/matrix";
import { Vector3 } from "../../../../../src/presentation/space/vector3";
import { HexGround } from "../../../../../src/rules/battle/hexGround";
import { HEX_SIZE } from "../../../../../src/rules/battle/hexLattice";
import { HexSpace } from "../../../../../src/rules/battle/hexSpace";
import { boardOf, obstacleOn } from "../../../support/battleFixtures";
import { shownBoard } from "../../../support/battleShown";

const HEX_SIDES = 6;
const cellAt = (x: number, z: number): LatticeCell => ({ at: { x, z }, past: 0, open: 0 });

describe("the ground's cells", () => {
  const space = hexGridOf(boardOf({ width: 10, depth: 10 }));
  const lattice = latticeOf(space, 2, () => true);
  const grid = lattice.cells.filter((cell) => cell.past === 0);

  it("are the grid's, and as many rings past its edge as asked", () => {
    expect(grid).toHaveLength(space.cells.length);
    expect(new Set(lattice.cells.map((cell) => cell.past))).toEqual(new Set([0, 1, 2]));
    expect(new Set(lattice.cells.map((cell) => keyOf(cell.at))).size).toBe(lattice.cells.length);
    expect(lattice.corners).toHaveLength(HEX_SIDES);
  });

  it("are each there once, however small they are and wherever their middles lie", () => {
    for (const across of [1, 0.6, 0.4, 0.3]) {
      for (const width of [10, 10.2, 11.7, 12.5]) {
        const fine = new HexSpace(boardOf({ width, depth: 10 }), new HexGround({ width, depth: 10 }, HEX_SIZE * across));
        expect(latticeOf(fine, 0, () => false).cells, `${across} of a hex on ${width} m`).toHaveLength(fine.cells.length);
      }
    }
  });

  it("know which of their sides the grid ends at", () => {
    const sidesOpen = (cell: LatticeCell) => cell.open.toString(2).replaceAll("0", "").length;
    const inside = grid.filter((cell) => space.neighbours(cell.at).length === HEX_SIDES);
    expect(inside.length).toBeGreaterThan(0);
    for (const cell of grid) expect(sidesOpen(cell)).toBe(HEX_SIDES - space.neighbours(cell.at).length);
  });

  it("end in a rim along every side with nothing beyond it, and leave out cells that aren't wanted", () => {
    const alone = latticeOf(space, 2, () => false);
    expect(alone.cells).toHaveLength(space.cells.length);
    expect(alone.rim.length).toBe(grid.reduce((sum, cell) => sum + HEX_SIDES - space.neighbours(cell.at).length, 0));
    expect(lattice.rim.every(({ cell }) => cell.past === 2)).toBe(true);
  });

  it("make a patch with a line round it, along every side that no other of the patch lies beyond", () => {
    const middle = grid.find((cell) => space.neighbours(cell.at).length === HEX_SIDES)!.at;
    const sides = (rim: number) => rim.toString(2).replaceAll("0", "").length;
    expect(patchOf([middle], lattice.corners).map(({ rim }) => sides(rim))).toEqual([HEX_SIDES]);
    const [inside, ...round] = patchOf([middle, ...space.neighbours(middle)], lattice.corners);
    expect(inside).toEqual({ at: middle, rim: 0 });
    expect(round.map(({ rim }) => sides(rim))).toEqual(Array(HEX_SIDES).fill(3));
  });
});

describe("the ground's cover", () => {
  const every = Array.from({ length: 400 }, (_, index) => cellAt(index % 20, Math.floor(index / 20)));
  const covers = (more: Parameters<typeof boardOf>[0]) => new Set(every.map((cell) => coverOf(cell, shownBoard(more))));

  it("follows the terrain's soil, with patches of another in it", () => {
    expect(covers({ soil: "grass" })).toEqual(new Set(["grass", "earth"]));
    expect(covers({ soil: "rock" })).toEqual(new Set(["rock", "earth"]));
    for (const soil of ["ash", "brimstone", "ice", "flesh", "flagstone"] as const) expect(covers({ soil }).size).toBe(2);
  });

  it("is cobbles on a road, and bare earth round a house where grass or earth can be worn down", () => {
    const road = shownBoard({ surfaces: [{ kind: "road", area: { x0: 8, z0: 0, x1: 12, z1: 20 } }] });
    expect(coverOf(cellAt(10, 5), road)).toBe("cobble");
    expect(coverOf(cellAt(3, 5), road)).not.toBe("cobble");
    const house = obstacleOn({ x0: 5, z0: 5, x1: 11, z1: 10 });
    const beside = every.filter(({ at }) => at.x >= 5 && at.x <= 11 && (at.z === 5 || at.z === 10));
    expect(new Set(beside.map((cell) => coverOf(cell, shownBoard({ obstacles: [house] }))))).toEqual(new Set(["earth"]));
    const onIce = shownBoard({ soil: "ice", obstacles: [house] });
    expect(beside.map((cell) => coverOf(cell, onIce))).toEqual(beside.map((cell) => coverOf(cell, shownBoard({ soil: "ice" }))));
  });
});

describe("pixel tiles", () => {
  const texel = (tile: PixelTile, x: number, y: number) => [...tile.bytes.subarray((y * TILE_SIZE + x) * 4, (y * TILE_SIZE + x) * 4 + 3)];

  it("wrap what sticks out over an edge, so they repeat without a seam", () => {
    const tile = new PixelTile("#000000", 1).rect(TILE_SIZE - 1, -1, 2, 2, "#ff8000");
    for (const [x, y] of [[TILE_SIZE - 1, TILE_SIZE - 1], [0, TILE_SIZE - 1], [TILE_SIZE - 1, 0], [0, 0]] as const) expect(texel(tile, x, y)).toEqual([255, 128, 0]);
    expect(texel(tile, 1, 1)).toEqual([0, 0, 0]);
  });

  it("mark what shines by itself apart from what is lit", () => {
    const tile = new PixelTile("#000000", 1).rect(0, 0, 1, 1, "#ff8000").shine(1, 0, 1, 1, "#ff8000");
    expect(texel(tile, 0, 0)).toEqual(texel(tile, 1, 0));
    expect([tile.bytes[3], tile.bytes[7]]).toEqual([255, SHINING]);
  });

  it("are painted the same each time, each texel lit or shining, from a few flat colours", () => {
    for (const paint of [...COVERS.map((cover) => COVER_TILES[cover]), ...Object.values(CLIFF_TILES), ...Object.values(SURFACE_TILES)]) {
      const { bytes } = paint();
      expect(bytes).toEqual(paint().bytes);
      const colours = new Set(Array.from({ length: TILE_SIZE * TILE_SIZE }, (_, index) => bytes.subarray(index * 4, index * 4 + 4).join()));
      expect(colours.size).toBeLessThanOrEqual(6);
      expect([...colours].every((colour) => colour.endsWith(",255") || colour.endsWith(`,${SHINING}`))).toBe(true);
    }
  });
});

describe("the ground's tiles", () => {
  /** Red with little blue and not much green, as embers are: brighter than any earth or blood. */
  const isHot = ([red = 0, green = 0, blue = 0]: Uint8Array) => red > 200 && blue < 80 && green < 190;

  it("glow only where molten rock shows: burnt ground is cold, with no sparks strewn over it", () => {
    const glowing = COVERS.filter((cover) => {
      const { bytes } = COVER_TILES[cover]();
      return Array.from({ length: TILE_SIZE * TILE_SIZE }, (_, index) => bytes.subarray(index * 4, index * 4 + 4)).some((texel) => texel[3] === SHINING || isHot(texel));
    });
    expect(glowing).toEqual(["lava_cracks"]);
  });
});

describe("a pixel fighter's eyes", () => {
  it("keep a pixel of skin between them, however close they fall, each on its own side", () => {
    expect(eyeColumns([10.2, 10.6], [true, true], 1)).toEqual([9, 11]);
    const [right, left] = eyeColumns([14, 10], [true, true], 1) as [number, number];
    expect(right - left).toBe(4);
  });

  it("are left out where the head hides them", () => {
    expect(eyeColumns([10, 12], [false, true], 1)[0]).toBeNull();
    expect(eyeColumns([10, 12], [true, false], 1)[1]).toBeNull();
    expect(eyeColumns([10, 12], [false, false], 1)).toEqual([null, null]);
  });

  it("are dark all over from afar, and from near too where they have no whites", () => {
    for (const [width, height, hasWhite] of [[1, 1, true], [2, 2, true], [3, 1, true], [12, 10, false]] as const) expect(eyeParts(width, height, hasWhite)).toEqual([{ x: 0, y: 0, across: width, high: height, of: "ink" }]);
  });

  it("show a white on both sides of the iris and none above it from near, all on whole pixels", () => {
    for (const [width, height] of FROM_NEAR) {
      const parts = eyeParts(width, height, true);
      const lowest = rowOf(parts, width, 0).filter((colour) => colour !== undefined);
      expect(lowest).toEqual(lowest.toReversed());
      expect([lowest[0] === "white", lowest[Math.floor(lowest.length / 2)] === "white"], `${width} by ${height}`).toEqual([true, false]);
      expect(new Set(rowOf(parts, width, height - 1)), `${width} by ${height}`).toEqual(new Set(["ink"]));
      expect(parts.every(({ x, y, across, high }) => [x, y, across, high].every(Number.isInteger))).toBe(true);
    }
  });

  it("are narrower the more they are seen from the side, never from above, and never gone", () => {
    const side = new Vector3(1, 0, 0);
    const [ahead, above, aslant, beside] = [new Vector3(0, 0, 1), new Vector3(0, 1, 0), new Vector3(0.6, 0, 0.8), side].map((toward) => shareSeen(side, toward)) as [number, number, number, number];
    expect([ahead, above]).toEqual([1, 1]);
    expect(aslant).toBeLessThan(ahead);
    expect(beside).toBeLessThan(aslant);
    expect(beside).toBeGreaterThan(0);
  });

  it("have a dark pupil in a ring of colour from nearer still, and are round below, with nothing missing above that", () => {
    for (const [width, height] of FROM_NEAR.filter(([wide, high]) => wide >= 8 && high >= 5)) {
      const parts = eyeParts(width, height, true);
      const [lowest, above] = [rowOf(parts, width, 0), rowOf(parts, width, 1)];
      expect([lowest[0], lowest.at(-1)], `${width} by ${height}`).toEqual([undefined, undefined]);
      expect(above.filter((colour, x) => colour !== above[x - 1]), `${width} by ${height}`).toEqual(["white", "iris", "ink", "iris", "white"]);
    }
  });
});

/** The sizes, in art pixels, of eyes seen from near. */
const FROM_NEAR = Array.from({ length: 18 * 15 }, (_, each) => [3 + (each % 18), 2 + Math.floor(each / 18)] as const);

/** The colours of an eye along one row of art pixels, from below. */
function rowOf(parts: ReturnType<typeof eyeParts>, width: number, y: number): readonly (string | undefined)[] {
  return Array.from({ length: width }, (_, x) => parts.findLast((part) => x >= part.x && x < part.x + part.across && y >= part.y && y < part.y + part.high)?.of);
}

describe("the pixel camera", () => {
  const PICTURE = { columns: 400, rows: 300, density: 24 };
  let engine: NullEngine;
  let camera: PixelCamera;

  function seenThrough(lens: PixelLens): PixelCamera {
    const made = new PixelCamera(new Scene(engine), lens);
    made.aimAt({ x: 12.34, z: 9.87 });
    made.place(PICTURE);
    return made;
  }

  const moveOn = (seen: PixelCamera, x: number, z: number) => seen.aimAt({ x: seen.target.x + x, z: seen.target.z + z });

  beforeEach(() => {
    engine = new NullEngine();
    camera = seenThrough(FLAT);
  });

  afterEach(() => engine.dispose());

  it("finds the ground under a spot in the picture, and that ground's spot again", () => {
    for (const seen of [camera, seenThrough(PERSPECTIVE)]) {
      const at = seen.groundAt(130, 220) as Point;
      const spot = seen.spotOf(new Vector3(at.x, 0, at.z));
      expect(spot.x).toBeCloseTo(130, 4);
      expect(spot.y).toBeCloseTo(220, 4);
    }
  });

  it("finds a spot in the picture where Babylon draws it, through either lens", () => {
    for (const seen of [camera, seenThrough(PERSPECTIVE)]) {
      const at = new Vector3(9, 1.5, 12);
      const spot = seen.spotOf(at);
      const drawn = spotIn(at, seen.camera.getViewMatrix(true).multiply(seen.camera.getProjectionMatrix(true)));
      expect(((drawn.x + 1) / 2) * PICTURE.columns).toBeCloseTo(spot.x, 2);
      expect(((drawn.y + 1) / 2) * PICTURE.rows).toBeCloseTo(spot.y, 2);
    }
  });

  it("tells the lines it looks along, by which a spot in the picture and its depth say where in the world it is", () => {
    for (const seen of [camera, seenThrough(PERSPECTIVE)]) {
      const at = new Vector3(9, 1.5, 12);
      const { x, y, depth } = seen.spotOf(at);
      const { eye, right, up, forward, still, deeper } = seen.lines;
      const covers = still + deeper * depth;
      const found = eye.add(forward.scale(depth)).add(right.scale((x - PICTURE.columns / 2) * covers)).add(up.scale((y - PICTURE.rows / 2) * covers));
      expect(found.subtract(at).length()).toBeLessThan(0.01);
    }
  });

  it("sees what is as near as its lens lets it, as a thing in a hand is, and nothing nearer", () => {
    const depthOf = (seen: PixelCamera, metresAway: number) => {
      const { position } = seen.camera;
      const ahead = seen.camera.getForwardRay().direction.scale(metresAway);
      return spotIn(position.add(ahead), seen.camera.getViewMatrix(true).multiply(seen.camera.getProjectionMatrix(true))).z;
    };
    const [near, far] = [0.3, 1.5];
    const nearest = seenThrough(PERSPECTIVE).camera.getEngine().isNDCHalfZRange ? 0 : -1;
    const isSeen = (lens: PixelLens, metresAway: number) => depthOf(seenThrough(lens), metresAway) > nearest;
    expect([isSeen(PERSPECTIVE, near), isSeen(PERSPECTIVE, far)]).toEqual([false, true]);
    expect([isSeen(perspectiveFrom(0.1), near), isSeen(perspectiveFrom(0.1), 0.05)]).toEqual([true, false]);
  });

  it("draws near things larger only with perspective, and then sees over the horizon when it looks low", () => {
    const leaning = seenThrough(PERSPECTIVE);
    const metreAt = (seen: PixelCamera, z: number) => seen.spotOf(new Vector3(12, 1, z)).y - seen.spotOf(new Vector3(12, 0, z)).y;
    expect(metreAt(camera, 4)).toBeCloseTo(metreAt(camera, 16), 4);
    expect(metreAt(leaning, 4)).toBeGreaterThan(metreAt(leaning, 16) * 1.2);
    for (const seen of [camera, leaning]) {
      seen.pitch = 0;
      seen.place(PICTURE);
    }
    expect(camera.groundAt(200, PICTURE.rows)).not.toBeNull();
    expect(leaning.groundAt(200, PICTURE.rows)).toBeNull();
    expect(leaning.groundAt(200, 0)).not.toBeNull();
  });

  it("moves evenly with perspective: no step, however small, has the picture stand still and then jump", () => {
    const leaning = seenThrough(PERSPECTIVE);
    const spots = Array.from({ length: 20 }, () => {
      moveOn(leaning, 0.01, 0.01);
      leaning.place(PICTURE);
      return leaning.spotOf(new Vector3(12, 0, 4));
    });
    const steps = spots.slice(1).map(({ x, y }, step) => Math.hypot(x - spots[step]!.x, y - spots[step]!.y));
    expect(Math.min(...steps)).toBeGreaterThan(0);
    expect(Math.max(...steps)).toBeLessThan(Math.min(...steps) * 1.1);
  });

  it("moves by whole art pixels without perspective, so still things keep the same pixels", () => {
    const share = () => {
      const { x, y } = camera.spotOf(new Vector3(3, 1, 4));
      return [x - Math.floor(x), y - Math.floor(y)];
    };
    const [x, y] = share();
    for (let step = 0; step < 5; step += 1) {
      moveOn(camera, 0.137, 0.071);
      camera.place(PICTURE);
      expect(share()[0]).toBeCloseTo(x as number, 4);
      expect(share()[1]).toBeCloseTo(y as number, 4);
    }
  });

  it("stands where a viewer stands and sees what they see, however steeply they look", () => {
    const eye = new Vector3(3, 9, -20);
    const [yaw, pitch, ahead, opening] = [0.4, -0.2, 20, 0.7];
    const seen = new PixelCamera(new Scene(engine), perspectiveFrom(0.5, () => opening));
    seen.standAt({ eye, yaw, pitch, ahead });
    seen.place({ ...PICTURE, density: PICTURE.rows / (2 * ahead * Math.tan(opening / 2)) });
    expect(Vector3.Distance(seen.camera.position, eye)).toBeCloseTo(0, 4);
    const far = eye.add(new Vector3(Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).scale(35));
    const spot = seen.spotOf(far);
    expect(Math.abs(spot.x - PICTURE.columns / 2)).toBeLessThanOrEqual(1);
    expect(Math.abs(spot.y - PICTURE.rows / 2)).toBeLessThanOrEqual(1);
    expect(spot.depth).toBeCloseTo(35, 1);
  });

  it("moves what lies far beyond along with a board, but for a viewer who stands in the scene only as they turn", () => {
    const { drift } = camera;
    moveOn(camera, 4, 0);
    camera.place(PICTURE);
    expect(camera.drift).not.toEqual(drift);
    const stood = (x: number, yaw: number) => {
      camera.standAt({ eye: { x, y: 9, z: 0 }, yaw, pitch: 0.2, ahead: 20 });
      camera.place(PICTURE);
      return camera.drift;
    };
    expect(stood(5, 0.1)).toEqual(stood(0, 0.1));
    expect(stood(0, 0.4).x).toBeGreaterThan(stood(0, 0.1).x);
  });

  it("tilts only so far, and lays a square over whole art pixels", () => {
    camera.pitch = 10;
    const steepest = camera.pitch;
    camera.pitch = -10;
    expect(steepest).toBeGreaterThan(camera.pitch);
    for (const seen of [camera, seenThrough(PERSPECTIVE)]) {
      seen.place(PICTURE);
      const square = seen.squareAt(50, 60, 80, 2, 3);
      const [low, high] = [new Vector3(0, 0, 0), new Vector3(1, 1, 0)].map((corner) => seen.spotOf(spotIn(corner, square)));
      expect([low?.x, low?.y, high?.x, high?.y].map((value) => Math.round((value as number) * 1000) / 1000)).toEqual([50, 60, 52, 63]);
      expect(low?.depth).toBeCloseTo(80, 3);
    }
  });
});

describe("the pixel picture", () => {
  const laptop = { columns: 683, rows: 317, pixel: 2 };

  it("reads each art pixel in more points the smaller it is as a whole, so that no frame costs too much", () => {
    const large = { columns: 1920, rows: 1080, pixel: 2 };
    expect(pointsAcross(laptop)).toBeGreaterThan(pointsAcross(large));
  });

  it("reads one that is as small as the canvas's own pixels in few, as nobody could tell shapes in it", () => {
    expect(pointsAcross({ ...laptop, pixel: 1 })).toBeLessThan(pointsAcross(laptop));
  });
});

describe("the pixel light", () => {
  /** Where a spot lies for a viewer who looks this way: how far to their right and how far ahead. */
  const seenBy = (yaw: number, { x, z }: { readonly x: number; readonly z: number }) => ({ right: x * Math.cos(yaw) - z * Math.sin(yaw), ahead: x * Math.sin(yaw) + z * Math.cos(yaw) });

  it("has the sun on the left of whoever a view opens for, high and behind them, whichever way they look", () => {
    for (const yaw of [0, 0.7, -2, Math.PI]) {
      const sun = sunFor(yaw);
      const { right, ahead } = seenBy(yaw, sun);
      expect([right < 0, sun.y > 0, ahead < 0]).toEqual([true, true, true]);
    }
  });

  it("throws shadows away from the sun, further the lower it stands", () => {
    const [low, high] = [new PixelLight(engineVector(new Vector3(-2, 1, 1))), new PixelLight(engineVector(new Vector3(-2, 3, 1)))];
    for (const { slant } of [low, high]) expect(slant.x / slant.y).toBeCloseTo(-2, 5);
    expect(low.slant.x).toBeGreaterThan(high.slant.x);
    expect(high.slant.x).toBeGreaterThan(0);
  });
});
