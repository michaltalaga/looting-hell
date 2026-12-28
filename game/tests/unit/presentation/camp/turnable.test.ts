// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Turntable } from "../../../../src/presentation/camp/campScene";
import { turnable } from "../../../../src/presentation/camp/turnable";

const settled = () => new Promise((resolve) => setTimeout(resolve));

let resized: (() => void)[] = [];
let place: HTMLElement;
/** How far they were turned at each drawing, and what lets each be done. */
let drawn: { readonly turned: number; readonly done: () => void }[] = [];
const leave = vi.fn();
const table: Turntable = { draw: (turned) => new Promise((resolve) => drawn.push({ turned, done: resolve })), leave };
const standThere = vi.fn(() => Promise.resolve<Turntable | null>(table));

/** Has the mouse do this at a point across the place. */
const mouse = (what: "pointerenter" | "pointerdown" | "pointermove" | "lostpointercapture", clientX = 0) => place.dispatchEvent(new MouseEvent(what, { clientX }));
/** Lets every drawing asked for be done. */
async function drawAll(): Promise<void> {
  for (let done = 0; done < drawn.length; done += 1) {
    drawn[done]?.done();
    await settled();
  }
}

beforeEach(() => {
  [resized, drawn] = [[], []];
  vi.clearAllMocks();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      private readonly tell: () => void;
      constructor(tell: () => void) {
        this.tell = tell;
      }
      observe(): void {
        resized.push(this.tell);
      }
      disconnect(): void {
        resized = resized.filter((tell) => tell !== this.tell);
      }
    },
  );
  place = turnable(document.createElement("span"), standThere);
  Object.assign(place, { setPointerCapture: () => undefined });
  place.append(document.createElement("img"));
  document.body.append(place);
});
afterEach(() => {
  place.remove();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("somebody to be turned round", () => {
  it("is made ready as the mouse comes over them, their picture left as it is", async () => {
    expect(standThere).not.toHaveBeenCalled();
    mouse("pointerenter");
    await settled();
    await drawAll();
    mouse("pointermove", 50);
    await settled();
    expect(drawn.map(({ turned }) => turned)).toEqual([0]);
    expect(place.querySelector("canvas")).toBeNull();
    expect(place.querySelector("img")).not.toBeNull();
  });

  it("turns with a drag, the further the longer it is, and goes on from there with the next", async () => {
    mouse("pointerdown", 100);
    mouse("pointermove", 140);
    await settled();
    await drawAll();
    expect(place.querySelector("canvas")).not.toBeNull();
    mouse("lostpointercapture");
    mouse("pointermove", 400);
    mouse("pointerdown", 10);
    mouse("pointermove", 0);
    await settled();
    await drawAll();
    const [first, second, ...more] = drawn.map(({ turned }) => turned) as [number, number, ...number[]];
    expect(first).toBeGreaterThan(0);
    expect(second).toBeCloseTo(first * 0.75);
    expect(more).toEqual([]);
    expect(standThere).toHaveBeenCalledOnce();
  });

  it("leaves out the turns that came and went while one was drawn, but never the last", async () => {
    mouse("pointerdown", 0);
    for (const at of [10, 20, 30, 40]) mouse("pointermove", at);
    await settled();
    expect(drawn).toHaveLength(1);
    await drawAll();
    expect(drawn).toHaveLength(2);
    expect(drawn[1]!.turned).toBeGreaterThanOrEqual(drawn[0]!.turned);
  });

  it("is put away once the place isn't on the page any more, and not before", async () => {
    mouse("pointerenter");
    await settled();
    await drawAll();
    for (const tell of resized) tell();
    await settled();
    expect(leave).not.toHaveBeenCalled();
    place.remove();
    for (const tell of resized) tell();
    await settled();
    expect(leave).toHaveBeenCalledOnce();
    expect(resized).toEqual([]);
  });

  it("stays as pictured where nobody can be turned", async () => {
    const warned = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    standThere.mockResolvedValueOnce(null);
    mouse("pointerdown", 0);
    mouse("pointermove", 40);
    await settled();
    expect(place.querySelector("canvas")).toBeNull();
    expect(warned).not.toHaveBeenCalled();
    place = turnable(place, () => Promise.reject(new Error("no such model")));
    mouse("pointerdown", 0);
    mouse("pointermove", 40);
    await settled();
    expect(warned).toHaveBeenCalled();
    expect(place.querySelector("img")).not.toBeNull();
  });
});
