import { Matrix, Vector3 } from "@babylonjs/core";
import { describe, expect, it, vi } from "vitest";
import { DepartingSouls } from "../../../../../src/presentation/afterBattle/babylon/departingSouls";
import { FieldClock } from "../../../../../src/presentation/afterBattle/babylon/fieldClock";
import { FieldLight, LIGHTS } from "../../../../../src/presentation/afterBattle/babylon/fieldLight";
import { LevelShafts } from "../../../../../src/presentation/afterBattle/babylon/levelShafts";
import type { CastMember } from "../../../../../src/presentation/camp/babylon/campBand";
import type { Shaft, Spotlight } from "../../../../../src/presentation/camp/babylon/campDrawing";
import { POSES } from "../../../../../src/presentation/camp/road/poses";
import { WOMAN } from "../../camp/campFixtures";

const FRAME = 0.05;
const settled = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("the time on the field", () => {
  it("wakes what waits in its order, sooner when it goes faster", async () => {
    const clock = new FieldClock();
    const woken: string[] = [];
    for (const [name, seconds] of [["late", 3], ["soon", 1]] as const) void clock.after(seconds).then(() => woken.push(name));
    expect(clock.pass(0.9)).toBe(0.9);
    await settled();
    expect(woken).toEqual([]);
    clock.times = 3;
    expect(clock.pass(1)).toBe(3);
    await settled();
    expect(woken).toEqual(["soon", "late"]);
    expect(clock.now).toBeCloseTo(3.9);
  });

  it("wakes everything at once when it is over", async () => {
    const clock = new FieldClock();
    const woken = vi.fn();
    void clock.after(100).then(woken);
    clock.finish();
    await settled();
    expect(woken).toHaveBeenCalledOnce();
  });
});

describe("the light over whoever all look at", () => {
  const setUp = () => {
    const shown: (readonly [Spotlight | null, number])[] = [];
    const light = new FieldLight({ spotlight: (spot, share = 1) => void shown.push([spot, share]) });
    const pass = (seconds: number) => {
      for (let gone = 0; gone < seconds; gone += FRAME) light.update(FRAME);
      return shown.at(-1)!;
    };
    return { light, pass };
  };

  it("comes over somebody, goes on to the next without jumping, and leaves them all", () => {
    const { light, pass } = setUp();
    expect(pass(1)).toEqual([null, 0]);
    light.over(new Vector3(0, 0, 0), "awaited");
    expect(pass(2)).toEqual([{ at: LIGHTS.awaited.over, strength: LIGHTS.awaited.strength, dark: LIGHTS.awaited.dark }, 1]);
    light.over(new Vector3(4, 0, 0), "alive");
    const [begins] = pass(FRAME);
    expect(begins!.at.x).toBeLessThan(1);
    expect(pass(2)[0]!.at.x).toBeCloseTo(4 + LIGHTS.alive.over.x);
    light.over(null);
    expect(pass(FRAME)[1]).toBeGreaterThan(0.9);
    expect(pass(2)[1]).toBe(0);
  });

  it("flares up with each beat of the heart", () => {
    const { light, pass } = setUp();
    light.over(new Vector3(0, 0, 0), "awaited");
    const still = pass(2)[0]!.strength;
    light.beat();
    expect(pass(FRAME)[0]!.strength).toBeGreaterThan(still * 1.5);
    expect(pass(2)[0]!.strength).toBeCloseTo(still, 2);
  });
});

describe("the light on whoever rises a level", () => {
  it("falls at once, fades, and is gone; the next one's takes its place", () => {
    let shown: Shaft | null = null;
    const shafts = new LevelShafts({ shaft: (shaft) => void (shown = shaft) });
    const at = (now: number) => {
      shafts.update(now);
      return shown as Shaft | null;
    };
    expect(at(0)).toBeNull();
    shafts.fall(new Vector3(1, 0, 0), 1);
    expect(at(1.4)?.share).toBe(1);
    expect(at(2.6)?.share).toBeLessThan(1);
    shafts.fall(new Vector3(2, 0, 0), 3);
    expect(at(3.4)).toMatchObject({ share: 1, at: { x: 2 } });
    at(9);
    expect(at(9.1)).toBeNull();
    shafts.fall(new Vector3(1, 0, 0), 10);
    shafts.clear();
    expect(at(10.5)).toBeNull();
  });
});

describe("the souls of the dead", () => {
  const body = (id: string): CastMember => ({ id, figure: WOMAN, pose: POSES.stand, x: 1, z: 2, turn: 30, height: 0 });

  it("rise out of their bodies alone, higher and higher, and are gone", () => {
    const show = vi.fn();
    const souls = new DepartingSouls({ body: () => undefined, show });
    const cast = [body("a"), body("b")];
    expect(souls.among(cast, 0)).toEqual(cast);
    souls.leave("a", 0);
    const seen = Array.from({ length: 60 }, (_, step) => souls.among(cast, step * 0.1).slice(2));
    const heights = seen.flatMap(([soul]) => (soul ? [Vector3.TransformCoordinates(Vector3.Zero(), soul.lifted ?? Matrix.Identity()).y] : []));
    expect(heights.length).toBeGreaterThan(20);
    expect(heights).toEqual(heights.toSorted((a, b) => a - b));
    expect(new Set(seen.map(({ length }) => length))).toEqual(new Set([0, 1]));
    expect(seen.at(-1)).toEqual([]);
    const brightness = show.mock.calls.map(([share]) => share as number);
    expect(Math.min(...brightness)).toBeLessThan(0.1);
    expect(Math.max(...brightness)).toBeLessThan(1);
    souls.leave("b", 10);
    souls.clear();
    expect(souls.among(cast, 12)).toEqual(cast);
  });
});
