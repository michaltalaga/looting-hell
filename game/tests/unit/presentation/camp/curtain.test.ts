// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Curtain } from "../../../../src/presentation/camp/babylon/curtain";

let view: HTMLElement;
let curtain: Curtain;
let loading: boolean;
let ready: boolean;
const isReady = vi.fn(() => ready);
const draw = vi.fn();
/** A frame drawn this long after the one before, in seconds. */
const frame = (seconds = 0.1) => curtain.draw({ loading, isReady, draw }, seconds);

beforeEach(() => {
  vi.clearAllMocks();
  view = document.createElement("div");
  curtain = new Curtain(view, "Coming");
  loading = true;
  ready = false;
});

describe("the curtain before a 3D view", () => {
  it("has no shaders made until every model is there, as those would be made again", () => {
    frame();
    expect(isReady).not.toHaveBeenCalled();
    loading = false;
    frame();
    expect(isReady).toHaveBeenCalled();
    expect(draw).not.toHaveBeenCalled();
    expect(curtain.isClosed).toBe(true);
  });

  it("opens on the first picture, unless drawing it asked for more shaders", () => {
    loading = false;
    ready = true;
    draw.mockImplementationOnce(() => {
      ready = false;
    });
    frame();
    expect(draw).toHaveBeenCalledOnce();
    expect(curtain.isClosed).toBe(true);
    ready = true;
    frame();
    expect(curtain.isClosed).toBe(false);
    expect(view.classList.contains("curtained")).toBe(false);
  });

  it("opens on what there is once the player has waited long enough", () => {
    frame(60);
    expect(draw).toHaveBeenCalledOnce();
    expect(curtain.isClosed).toBe(false);
  });
});
