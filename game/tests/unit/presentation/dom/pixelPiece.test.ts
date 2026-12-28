// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sheetInPixels } from "../../../../src/presentation/dom/pixelPiece";
import { recordingContext, recordingTools } from "../board/sheetFixtures";

const settled = () => new Promise((resolve) => setTimeout(resolve));
const WORN = { borderImageSource: 'url("note.webp")', borderImageSlice: "120 fill", borderImageWidth: "60px", borderImageOutset: "20px" };

let resized: (() => void)[] = [];

/** A sheet so many page pixels wide and high, worn as its style says, once it is on the page. */
async function sheet(style: Partial<typeof WORN>, artPixel: string, { wide = 360, high = 160 } = {}) {
  const recorded = recordingContext([200, 190, 160, 255]);
  vi.spyOn(window, "getComputedStyle").mockReturnValue({ borderImageSource: "none", ...style, getPropertyValue: () => artPixel } as unknown as CSSStyleDeclaration);
  const element = sheetInPixels(document.createElement("div"), recordingTools(recorded.context).paint);
  Object.defineProperties(element, { offsetWidth: { value: wide }, offsetHeight: { value: high } });
  document.body.append(element);
  for (const tell of resized) tell();
  await settled();
  return { element, canvas: element.querySelector("canvas"), ...recorded };
}

beforeEach(() => {
  resized = [];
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
    },
  );
});
afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("a sheet of the UI kit in pixel art", () => {
  it("is drawn in whole art pixels, round what wears it as far as its piece reaches", async () => {
    const { element, canvas } = await sheet(WORN, "2");
    expect([canvas?.width, canvas?.height]).toEqual([200, 100]);
    expect([canvas?.style.width, canvas?.style.height, canvas?.style.left]).toEqual(["400px", "200px", "-20px"]);
    expect(element.classList.contains("piece-in-pixels")).toBe(true);
  });

  it("is brought to a few colours", async () => {
    const { painted } = await sheet(WORN, "2");
    const { data } = painted.at(-1)!;
    expect(new Set(Array.from({ length: data.length / 4 }, (_, at) => data.slice(at * 4, at * 4 + 3).join())).size).toBe(1);
    expect([...data.slice(0, 3)]).not.toEqual([200, 190, 160]);
  });

  it("stays as its style has it in ordinary 3D, and where the warband has no such piece", async () => {
    for (const [style, pixel] of [[WORN, ""], [{}, "2"]] as const) {
      const { element, canvas } = await sheet(style, pixel);
      expect(canvas).toBeNull();
      expect(element.classList.contains("piece-in-pixels")).toBe(false);
    }
  });
});
