import { describe, expect, it, vi } from "vitest";
import { PickBox } from "../../../../src/presentation/battle/pickBox";
import type { LaidAt, Layer } from "../../../../src/presentation/ui/layer";

function pickBox(canBox: boolean | null = true) {
  let laid: LaidAt | null = null;
  const layer = { lay: () => ({ takes: { width: 0, height: 0 }, show: () => undefined, put: (at: LaidAt | null) => void (laid = at), take: () => undefined }) } as Partial<Layer> as Layer;
  /** Where the picture lies in the window. */
  const view = { layer, box: { left: 50, top: 20, right: 850, bottom: 620 } };
  const [boxed, boxDone] = [vi.fn(), vi.fn()];
  return { box: new PickBox(view, () => (canBox === null ? null : { canBox: () => canBox, boxed, boxDone })), boxed, boxDone, laid: () => laid };
}

describe("the box drawn round several fighters", () => {
  it("shows while it is drawn, whichever way it is drawn, and tells all the while what part of the picture it takes in", () => {
    const { box, boxed, boxDone, laid } = pickBox();
    expect(laid()).toBeNull();
    box.draw({ x: 250, y: 220 }, { x: 150, y: 260 });
    expect(laid()).toMatchObject({ spot: { x: 150, y: 240 }, size: { width: 100, height: 40 } });
    expect(boxed).toHaveBeenLastCalledWith({ left: 100, top: 200, right: 200, bottom: 240 });
    expect(boxDone).not.toHaveBeenCalled();
    box.end({ x: 250, y: 220 }, { x: 150, y: 270 });
    expect(laid()).toBeNull();
    expect(boxed).toHaveBeenLastCalledWith({ left: 100, top: 200, right: 200, bottom: 250 });
    expect(boxDone.mock.calls).toEqual([[true]]);
  });

  it("is gone when given up, and says that nothing is to come of it", () => {
    const { box, boxDone, laid } = pickBox();
    box.draw({ x: 250, y: 220 }, { x: 150, y: 260 });
    box.giveUp();
    expect(laid()).toBeNull();
    expect(boxDone.mock.calls).toEqual([[false]]);
  });

  it("begins only where whoever listens takes boxes now", () => {
    expect(pickBox().box.begins()).toBe(true);
    expect(pickBox(false).box.begins()).toBe(false);
    expect(pickBox(null).box.begins()).toBe(false);
  });
});
