import type { Effect } from "@babylonjs/core";
import { NullEngine, Scene, Vector3 as EngineVector } from "@babylonjs/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { FootLight } from "../../../../../src/presentation/battle/footLight";
import { PERSPECTIVE } from "../../../../../src/presentation/battle/babylon/pixel/pixelLens";
import { PixelCamera } from "../../../../../src/presentation/battle/babylon/pixel/pixelCamera";
import { PixelLight } from "../../../../../src/presentation/battle/babylon/pixel/pixelLight";
import { BoardTouches } from "../../../../../src/presentation/battle/babylon/pixel/touches/boardTouches";
import type { Surroundings } from "../../../../../src/presentation/battle/babylon/pixel/touches/pixelTouch";
import { readBy } from "../../../../../src/presentation/battle/babylon/pixel/touches/pixelTouch";
import { placeTintOf } from "../../../../../src/presentation/battle/babylon/pixel/touches/placeColours";
import { nearestTo } from "../../../../../src/presentation/battle/babylon/pixel/touches/surroundings";
import { Vector3 } from "../../../../../src/presentation/space/vector3";

const MOOD = { sky: "#000000", fog: "#000000", darkness: 0 };
const PICTURE = { columns: 400, rows: 300, density: 24 };

/** A shader that writes down what it is given. */
class WrittenEffect {
  readonly given = new Map<string, readonly number[]>();
  readonly setFloat = (name: string, value: number) => void this.given.set(name, [value]);
  readonly setInt = this.setFloat;
  readonly setFloat2 = (name: string, ...values: number[]) => void this.given.set(name, values);
  readonly setFloat3 = this.setFloat2;
  readonly setFloat4 = this.setFloat2;
  readonly setArray4 = (name: string, values: number[]) => void this.given.set(name, values);
  readonly setArray3 = this.setArray4;
}

describe("what is laid over the picture of a battlefield", () => {
  let engine: NullEngine;
  let around: Surroundings;
  let touches: BoardTouches;

  beforeEach(() => {
    engine = new NullEngine();
    const camera = new PixelCamera(new Scene(engine), PERSPECTIVE);
    camera.aimAt({ x: 10, z: 10 });
    camera.place(PICTURE);
    around = { camera, light: new PixelLight(new EngineVector(0, 1, 0)) };
    touches = new BoardTouches();
  });

  afterEach(() => engine.dispose());

  /** All that the shader is given for the next picture. */
  function given(): ReadonlyMap<string, readonly number[]> {
    const effect = new WrittenEffect();
    for (const each of readBy(touches.all)) each.give(effect as unknown as Effect, around);
    return effect.given;
  }

  it("defines everything once, before it is read, and gives every number it asks for", () => {
    const read = readBy(touches.all);
    expect(new Set(read).size).toBe(read.length);
    for (const touch of touches.all) {
      expect(touch.glsl).toContain(`void ${touch.name}(inout Shown here)`);
      for (const need of touch.needs) expect(read.indexOf(need)).toBeLessThan(read.indexOf(touch));
    }
    touches.showPlace({ ...MOOD, mist: { colour: "#808080", thickness: 50, height: 0.5 } });
    expect(new Set(given().keys())).toEqual(new Set(read.flatMap(({ uniforms }) => uniforms)));
    for (const { glsl, uniforms } of read) for (const name of uniforms) expect(glsl).toMatch(new RegExp(`uniform [^;]*\\b${name}\\b`));
  });

  it("is a place's own colours, and those of what is painted where it has none", () => {
    touches.showPlace({ ...MOOD, colours: { shadows: "#203060", lights: "#ffcc66", contrast: 120, vividness: 80 } });
    const [shadowRed, shadowYellow, lightRed, lightYellow] = given().get("placeTints")!;
    expect(shadowYellow).toBeLessThan(0);
    expect(lightYellow).toBeGreaterThan(0);
    expect(Math.hypot(shadowRed!, shadowYellow!)).toBeGreaterThan(0);
    expect(lightRed).toBeCloseTo(placeTintOf("#ffcc66")[0]);
    expect(given().get("placeStrength")).toEqual([1.2, 0.8]);
    touches.showPlace(MOOD);
    for (const tint of given().get("placeTints")!) expect(tint).toBeCloseTo(0, 5);
    expect(given().get("placeStrength")).toEqual([1, 1]);
  });

  it("is mist only where the place has some", () => {
    touches.showPlace({ ...MOOD, mist: { colour: "#808080", thickness: 50, height: 0.6 } });
    expect([given().get("mistThick"), given().get("mistHigh")]).toEqual([[0.5], [0.6]]);
    touches.showPlace(MOOD);
    expect(given().get("mistThick")).toEqual([0]);
  });

  it("keeps clear of the feet of fighters, those nearest to the viewer first where there are more than it can hold", () => {
    const foot = (x: number): FootLight => ({ at: { x, y: 3, z: 10 }, rise: { x: 0, z: 0 }, room: 2, colour: "#ff0000", strength: 1 });
    touches.follow({ feet: [foot(12)], lit: [] });
    expect(given().get("feetCount")).toEqual([1]);
    expect(given().get("feet")!.slice(0, 3)).toEqual([12, 3, 10]);
    touches.follow({ feet: Array.from({ length: 100 }, (_, each) => foot(110 - each)), lit: [] });
    const count = given().get("feetCount")![0]!;
    expect(count).toBeLessThan(100);
    const kept = Array.from({ length: count }, (_, each) => given().get("feet")![each * 4]!);
    expect(Math.max(...kept)).toBeLessThan(60);
    expect(given().get("feet")!.length).toBeGreaterThanOrEqual(count * 4);
  });

  it("lights the edge of a fighter toward the lamp, on the side it is on in the picture", () => {
    const { right } = around.camera.lines;
    const lit = (side: number) => {
      touches.follow({ feet: [], lit: [{ at: new Vector3(10, 1, 10), toward: right.scale(side), colour: "#ff8a24", strength: 1 }] });
      return given().get("litWay")!;
    };
    expect(lit(1)[0]).toBeCloseTo(1);
    expect(lit(-1)[0]).toBeCloseTo(-1);
    expect(lit(1)[3]).toBeGreaterThan(0);
    expect(given().get("litCount")).toEqual([1]);
  });

  it("is a glow round each lamp that has one, where it is in the picture, and none round those that haven't or are behind the viewer", () => {
    const at = new Vector3(11, 1, 10);
    const lamp = { colour: "#ff8a24", reach: 6 };
    around.light.shine([{ at, ...lamp, halo: 1.5 }, { at: new Vector3(9, 1, 10), ...lamp }, { at: around.camera.lines.eye.subtract(around.camera.lines.forward.scale(5)), ...lamp, halo: 1.5 }]);
    around.light.lightNear(around.camera.target);
    expect(given().get("glowCount")).toEqual([1]);
    const spot = around.camera.spotOf(at);
    expect(given().get("glows")!.slice(0, 2)).toEqual([spot.x, spot.y]);
  });
});

describe("a place's tint", () => {
  it("leans the way its colour does, by no more than a purer one could, and not at all for grey", () => {
    const [red, yellow] = placeTintOf("#ff0000");
    const [paleRed] = placeTintOf("#8a7a7a");
    expect(red).toBeGreaterThan(paleRed);
    expect(paleRed).toBeGreaterThan(0);
    expect(Math.hypot(red, yellow)).toBeLessThan(0.1);
    for (const lean of placeTintOf("#808080")) expect(lean).toBeCloseTo(0, 5);
  });
});

describe("the nearest of many", () => {
  it("are all of them where they fit", () => {
    const some = [{ x: 9, z: 0 }, { x: 1, z: 0 }];
    expect(nearestTo({ x: 0, z: 0 }, some, 2)).toBe(some);
    expect(nearestTo({ x: 0, z: 0 }, some, 1)).toEqual([{ x: 1, z: 0 }]);
  });
});
