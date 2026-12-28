import { beforeEach, describe, expect, it, vi } from "vitest";
import { Curtain } from "../../../../src/presentation/camp/view/curtain";

/** What the view is hidden behind. */
let words: string | null;
let curtain: Curtain;
let loading: boolean;
let ready: boolean;
const isReady = vi.fn(() => ready);
const draw = vi.fn();
/** A frame drawn this long after the one before, in seconds. */
const frame = (seconds = 0.1) => curtain.draw({ loading, isReady, draw }, seconds);

beforeEach(() => {
  vi.clearAllMocks();
  words = null;
  curtain = new Curtain({ hideBehind: (said) => void (words = said) }, "Coming");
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
    expect(words).toBe("Coming");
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
    expect(words).toBeNull();
  });

  it("opens on what there is once the player has waited long enough", () => {
    frame(60);
    expect(draw).toHaveBeenCalledOnce();
    expect(curtain.isClosed).toBe(false);
  });
});
