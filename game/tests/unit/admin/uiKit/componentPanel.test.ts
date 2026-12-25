// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { JsonObject } from "../../../../admin/editor/json.ts";
import type { PanelView } from "../../../../admin/editor/schema.ts";
import { UI_COMPONENT_PANEL } from "../../../../admin/lootingHell/uiKit/componentPanel.ts";

const BUTTON = { id: "button", name: "Button", description: "a button", madeOf: "button", scaling: "nine-slice", shape: "rectangle", width: 192, height: 64, cornerWidth: 20, cornerHeight: 8, reach: 4, states: {} };

/** A component being edited, with the listeners the panel left. */
function viewOf(record: JsonObject): { view: PanelView; edit: (next: JsonObject) => void } {
  let current = record;
  const listeners = new Set<() => void>();
  const view: PanelView = {
    collection: "ui-components",
    recordId: "button",
    content: () => new Map([["ui-components", [current]]]),
    madeFileUrl: () => null,
    cellModelUrl: () => null,
    previewedItem: () => null,
    onChange: (listener) => (listeners.add(listener), () => listeners.delete(listener)),
  };
  return {
    view,
    edit: (next) => {
      current = next;
      for (const listener of listeners) listener();
    },
  };
}

let painted: { width: number; height: number; pixels: Uint8ClampedArray }[];

beforeEach(() => {
  painted = [];
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    createImageData: (width: number, height: number) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }),
    putImageData: (image: { width: number; height: number; data: Uint8ClampedArray }) => painted.push({ width: image.width, height: image.height, pixels: image.data }),
  } as never);
});
afterEach(() => vi.restoreAllMocks());

describe("a UI component's panel", () => {
  it("draws the component's plain sketch at its own shape, and again when it changes", () => {
    const host = document.createElement("aside");
    const { view, edit } = viewOf(BUTTON);
    const stop = UI_COMPONENT_PANEL.mount(host, view);
    expect(UI_COMPONENT_PANEL.collection).toBe("ui-components");
    expect(painted).toHaveLength(1);
    expect((painted[0]?.width ?? 0) / (painted[0]?.height ?? 1)).toBe(BUTTON.width / BUTTON.height);
    expect(host.querySelector("canvas")?.style.width).toBe("240px");
    expect(painted[0]?.pixels.some((value, index) => index % 4 === 0 && value === 0)).toBe(true);
    edit({ ...BUTTON, name: "Knob" });
    expect(painted).toHaveLength(1);
    edit({ ...BUTTON, width: 64 });
    expect(painted).toHaveLength(2);
    expect(painted[1]?.width).toBe(painted[1]?.height);
    stop();
    expect(host.childElementCount).toBe(0);
  });

  it("says why a component can't be drawn instead of a sketch", () => {
    const host = document.createElement("aside");
    const { view } = viewOf({ ...BUTTON, description: "" });
    UI_COMPONENT_PANEL.mount(host, view);
    expect(host.querySelector("canvas")?.hidden).toBe(true);
    expect(host.querySelector("figcaption")?.textContent).not.toBe("");
    expect(painted).toHaveLength(0);
  });
});
