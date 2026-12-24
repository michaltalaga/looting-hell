import { NullEngine, Scene } from "@babylonjs/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { retireEngine } from "../../../../src/presentation/battle/babylon/retireEngine";

const A_WHILE = 1000;
const FAR_TOO_LONG = 60_000;
const MODEL = {};

let engine: NullEngine;
let scene: Scene;
/** Whether the engine was still there at each take-down of what it drew. */
let takenDown: boolean[];

const retire = () => retireEngine(engine, () => takenDown.push(!engine.isDisposed));

beforeEach(() => {
  vi.useFakeTimers();
  engine = new NullEngine();
  scene = new Scene(engine);
  takenDown = [];
});

afterEach(() => {
  engine.dispose();
  vi.useRealTimers();
});

describe("putting an engine away", () => {
  it("takes down what it drew, then the engine, at once where nothing is under way", () => {
    retire();
    expect(takenDown).toEqual([true]);
    expect([engine.isDisposed, scene.isDisposed]).toEqual([true, true]);
  });

  it("waits for models still loading and shaders still compiling, while it draws nothing more", () => {
    const compiling = vi.spyOn(engine, "areAllEffectsReady").mockReturnValue(false);
    const stopped = vi.spyOn(engine, "stopRenderLoop");
    scene.addPendingData(MODEL);
    retire();
    expect(stopped).toHaveBeenCalled();
    vi.advanceTimersByTime(A_WHILE);
    compiling.mockReturnValue(true);
    vi.advanceTimersByTime(A_WHILE);
    expect([takenDown, engine.isDisposed, scene.isDisposed]).toEqual([[], false, false]);
    scene.removePendingData(MODEL);
    vi.advanceTimersByTime(A_WHILE);
    expect([takenDown, engine.isDisposed]).toEqual([[true], true]);
  });

  it("goes in the end though a model never comes", () => {
    scene.addPendingData(MODEL);
    retire();
    vi.advanceTimersByTime(FAR_TOO_LONG);
    expect([takenDown, engine.isDisposed]).toEqual([[true], true]);
  });
});
