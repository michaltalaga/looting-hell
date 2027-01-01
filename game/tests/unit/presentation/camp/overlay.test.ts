import { describe, expect, it } from "vitest";
import { Overlay } from "../../../../src/presentation/camp/view/overlay";
import { Vector3 } from "../../../../src/presentation/space/vector3";
import type { LaidAt, Layer } from "../../../../src/presentation/ui/layer";
import type { Piece } from "../../../../src/presentation/ui/piece";
import { box } from "../../../../src/presentation/ui/pieces";

/** A viewer 10 m before the middle of the world, who looks at it. */
const EYE = { at: new Vector3(0, 1, -10), turn: 0, down: 0, opening: 0.8, aspect: 4 / 3, near: 0.1, far: 100 };

/** A layer that writes down on which layer of the picture each piece is, by its name. */
function writtenLayer(takes = { width: 0, height: 0 }): { readonly layer: Layer; readonly orders: ReadonlyMap<string, number>; readonly lifts: ReadonlyMap<string, number> } {
  const orders = new Map<string, number>();
  const lifts = new Map<string, number>();
  const nameOf = (piece: Piece) => (piece as { readonly name: string }).name;
  const layer: Layer = {
    lay: (piece) => ({
      takes,
      put: (at: LaidAt | null) => {
        orders.set(nameOf(piece), at?.order ?? Number.NaN);
        lifts.set(nameOf(piece), at?.lift ?? 0);
      },
      show: () => undefined,
      take: () => undefined,
    }),
    cover: (piece) => ({ over: (_outline, _light, order) => orders.set(nameOf(piece), order), show: () => undefined, take: () => undefined }),
    lightAll: () => undefined,
  };
  return { layer, orders, lifts };
}

describe("what is laid over a picture", () => {
  it("has whoever stands nearer to the viewer on top, however close behind them somebody else is and whoever came first", () => {
    const { layer, orders } = writtenLayer();
    const overlay = new Overlay(layer);
    const APART = 0.1;
    const metres = Array.from({ length: 12 }, (_, index) => index * APART);
    for (const behind of metres.toReversed()) overlay.lay(box({ name: `${behind}` }), new Vector3(0, 0, behind), 2);
    overlay.arrange(EYE, 800, 600);
    const seen = metres.map((behind) => orders.get(`${behind}`)!);
    expect(new Set(seen).size).toBe(metres.length);
    expect(seen).toEqual(seen.toSorted((one, other) => other - one));
  });

  it("has a plate that another hangs before go up over that one, and leaves those that are clear of each other, and whatever is no plate, where they are", () => {
    const { layer, lifts } = writtenLayer({ width: 100, height: 30 });
    const overlay = new Overlay(layer);
    overlay.hang(box({ name: "behind" }), new Vector3(0.1, 0, 2));
    overlay.hang(box({ name: "before" }), new Vector3(0, 0, 0));
    overlay.hang(box({ name: "aside" }), new Vector3(3, 0, 1));
    overlay.lay(box({ name: "somebody" }), new Vector3(0, 0, 1), 0);
    overlay.arrange(EYE, 800, 600);
    expect(lifts.get("behind")).toBeGreaterThan(0);
    for (const name of ["before", "aside", "somebody"]) expect(lifts.get(name)).toBe(0);
  });

  it("has what somebody says go up over a plate that hangs there, which stays, and only for as long as it does", () => {
    const { layer, lifts } = writtenLayer({ width: 100, height: 30 });
    const overlay = new Overlay(layer);
    const liftOfWords = () => [...lifts].find(([name]) => name.startsWith("spoken"))?.[1];
    const plate = box({ name: "plate" });
    overlay.hang(plate, new Vector3(0.1, 1.9, 0));
    overlay.hang(box({ name: "aside" }), new Vector3(3, 1.9, 0));
    overlay.say([{ key: "wants", by: "smith", words: "That cauldron, I want it.", isEnding: false }], { headOf: () => new Vector3(0, 1.8, 0), nameOver: () => null });
    overlay.arrange(EYE, 800, 600);
    expect(liftOfWords()).toBeGreaterThan(30);
    for (const name of ["plate", "aside"]) expect(lifts.get(name)).toBe(0);
    overlay.take(plate);
    overlay.arrange(EYE, 800, 600);
    expect(liftOfWords()).toBe(0);
  });

  it("has a part of a thing over the whole of it, also where its middle lies further off, but under whatever stands before both", () => {
    const { layer, orders } = writtenLayer();
    const overlay = new Overlay(layer);
    const [whole, part, before] = [box({ name: "whole" }), box({ name: "part" }), box({ name: "before" })];
    const at = (away: number) => [new Vector3(-1, 0, away), new Vector3(1, 2, away)];
    overlay.cover(part, at(0.5), null, whole);
    overlay.cover(whole, at(0));
    overlay.cover(before, at(-1));
    overlay.arrange(EYE, 800, 600);
    expect(orders.get("part")).toBeGreaterThan(orders.get("whole")!);
    expect(orders.get("before")).toBeGreaterThan(orders.get("part")!);
  });
});
