import { describe, expect, it, vi } from "vitest";
import { DepartingSouls } from "../../../../../src/presentation/afterBattle/babylon/departingSouls";
import { FieldClock } from "../../../../../src/presentation/afterBattle/babylon/fieldClock";
import { FieldLight, LIGHTS } from "../../../../../src/presentation/afterBattle/babylon/fieldLight";
import { LevelShafts } from "../../../../../src/presentation/afterBattle/babylon/levelShafts";
import type { Shaft, Spotlight, Vapour } from "../../../../../src/presentation/camp/babylon/campDrawing";
import { Vector3 } from "../../../../../src/presentation/space/vector3";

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
    light.over(() => Vector3.Zero(), "awaited");
    expect(pass(2)).toEqual([{ on: Vector3.Zero(), ...LIGHTS.awaited }, 1]);
    light.over(() => new Vector3(4, 0, 0), "alive");
    const [begins] = pass(FRAME);
    expect(begins!.on.x).toBeLessThan(1);
    expect(pass(2)[0]!.on.x).toBeCloseTo(4);
    light.over(null);
    expect(pass(FRAME)[1]).toBeGreaterThan(0.9);
    expect(pass(2)[1]).toBe(0);
  });

  it("stays on the middle of them wherever they go", () => {
    const { light, pass } = setUp();
    let middle = Vector3.Zero();
    light.over(() => middle, "awaited");
    pass(2);
    middle = new Vector3(3, middle.y, middle.z);
    expect(pass(FRAME)[0]!.on.x).toBe(3);
  });

  it("hangs right above them, never to one side", () => {
    for (const { from } of Object.values(LIGHTS)) expect(from.x).toBe(0);
  });

  it("flares up with each beat of the heart", () => {
    const { light, pass } = setUp();
    light.over(() => Vector3.Zero(), "awaited");
    const still = pass(2)[0]!.strength;
    light.beat();
    expect(pass(FRAME)[0]!.strength).toBeGreaterThan(still * 1.5);
    expect(pass(2)[0]!.strength).toBeCloseTo(still, 2);
  });
});

describe("the light on whoever rises a level", () => {
  const setUp = () => {
    let shown: readonly Shaft[] = [];
    const shafts = new LevelShafts({ shafts: (falling) => void (shown = falling) });
    const at = (now: number) => {
      shafts.update(now);
      return shown;
    };
    return { shafts, at };
  };

  it("falls at once, fades, and is gone", () => {
    const { shafts, at } = setUp();
    expect(at(0)).toEqual([]);
    shafts.fall(new Vector3(1, 0, 0), 1);
    expect(at(1.4)).toMatchObject([{ share: 1, at: { x: 1 } }]);
    expect(at(2.6)[0]?.share).toBeLessThan(1);
    expect(at(9)).toEqual([]);
    shafts.fall(new Vector3(1, 0, 0), 10);
    shafts.clear();
    expect(at(10.5)).toEqual([]);
  });

  it("never goes out all at once, whoever rises next", () => {
    const { shafts, at } = setUp();
    shafts.fall(new Vector3(1, 0, 0), 0);
    at(1.4);
    shafts.fall(new Vector3(2, 0, 0), 1.5);
    const first = () => at(now).find((shaft) => shaft.at.x === 1)?.share ?? 0;
    let now = 1.5;
    for (let before = first(); before > 0;) {
      now += FRAME;
      const after = first();
      expect(before - after).toBeLessThan(0.1);
      before = after;
    }
    expect(at(now)).toMatchObject([{ at: { x: 2 } }]);
  });
});

describe("the souls of the dead", () => {
  const lyingAt = (x: number): Vapour["off"] => [new Vector3(x, 0, 0), new Vector3(x + 2, 0, 0)];
  const setUp = () => {
    let shown: Vapour | null = null;
    const souls = new DepartingSouls({ vapour: (vapour) => void (shown = vapour) });
    const at = (now: number) => {
      souls.update(now);
      return shown as Vapour | null;
    };
    return { souls, at };
  };

  it("steam off the body more and more, from where it lies by then, and are gone", () => {
    const { souls, at } = setUp();
    expect(at(0)).toBeNull();
    let lies = lyingAt(1);
    souls.leave(() => lies, 0);
    expect(at(0.1)).toBeNull();
    const first = at(1);
    expect(first?.off).toBe(lies);
    lies = lyingAt(1.5);
    const next = at(3);
    expect(next?.off).toBe(lies);
    expect(next!.share).toBeGreaterThan(first!.share);
    expect(at(20)).toBeNull();
    expect(at(1)).toBeNull();
  });

  it("are seen of the latest dead alone, and no more once all is skipped", () => {
    const { souls, at } = setUp();
    souls.leave(() => lyingAt(1), 0);
    souls.leave(() => lyingAt(5), 1);
    expect(at(3)?.off[0].x).toBe(5);
    souls.clear();
    expect(at(3.1)).toBeNull();
  });
});
