import { describe, expect, it } from "vitest";
import { bandWidth, guidePicture, shapeCoverage } from "../../../../admin/lootingHell/uiKit/guide.ts";
import { NORMAL, normalOf } from "../../../../admin/lootingHell/uiKit/kitStep.ts";
import { blankPicture, colourOf, contrast, drawn, labOf, pixelAt } from "../../../../admin/lootingHell/uiKit/picture.ts";
import type { Picture, Rgba } from "../../../../admin/lootingHell/uiKit/picture.ts";
import { CUT_STEP } from "../../../../admin/lootingHell/uiKit/steps/cutStep.ts";
import { GUIDE_STEP, aiSize } from "../../../../admin/lootingHell/uiKit/steps/guideStep.ts";
import { RECOLOUR_STEP, paletteOf } from "../../../../admin/lootingHell/uiKit/steps/recolourStep.ts";
import { SEAMLESS_STEP, repeatingAcross, repeatingDown } from "../../../../admin/lootingHell/uiKit/steps/seamlessStep.ts";
import { STATES_STEP } from "../../../../admin/lootingHell/uiKit/steps/statesStep.ts";
import { BUTTON, FRAME, PALETTE, TOKEN, workOf } from "./support.ts";

const say = () => undefined;
const lightness = (colour: Rgba) => colour[0] + colour[1] + colour[2];
/** A picture with every column a different grey, so moved columns can be told apart. */
const stripes = (width: number, height: number): Picture => drawn(width, height, (x) => [x * 4, x * 4, x * 4, 255]);

describe("the layout guide", () => {
  it("is drawn at about a million pixels in the piece's own shape, its sides a multiple of 32", () => {
    expect(aiSize(FRAME)).toEqual({ width: 1024, height: 768 });
    expect(aiSize(BUTTON)).toEqual({ width: 1024, height: 512 });
  });

  it("sketches a frame's outline and the edge of its middle in lines, on a white ground with a margin all round", async () => {
    const guide = normalOf(await GUIDE_STEP.run(workOf(FRAME), say));
    const row = Math.floor(guide.height / 2);
    const isLine = (x: number) => lightness(pixelAt(guide, x, row)) === 0;
    expect(pixelAt(guide, 0, 0)).toEqual([255, 255, 255, 255]);
    const lines = Array.from({ length: guide.width }, (_, x) => x).filter((x) => isLine(x) && !isLine(x - 1));
    expect(lines).toHaveLength(4);
    const [outline = 0, middle = 0] = lines;
    expect(outline).toBeGreaterThan(0);
    const scale = (guide.width - 2 * outline) / FRAME.width;
    expect(Math.abs(middle - outline - FRAME.border * scale)).toBeLessThan(scale * 2);
    expect(isLine(guide.width / 2)).toBe(false);
  });

  it("sketches a round piece's rim inside its outline, the ground around it white", () => {
    const guide = guidePicture(TOKEN, 100, 100);
    expect(pixelAt(guide, 0, 0)).toEqual([255, 255, 255, 255]);
    expect(lightness(pixelAt(guide, 50, 0))).toBe(0);
    expect(lightness(pixelAt(guide, 50, 50))).toBe(765);
    expect(bandWidth(TOKEN)).toBeGreaterThan(0);
  });

  it("rounds a rounded piece's corners", () => {
    const coverage = shapeCoverage(BUTTON);
    expect(coverage(0, 0)).toBe(0);
    expect(coverage(BUTTON.width / 2, 0)).toBeGreaterThan(0.9);
    expect(shapeCoverage({ ...BUTTON, scaling: "whole" })(0, 0)).toBe(0);
    expect(shapeCoverage(FRAME)(0, 0)).toBe(1);
  });
});

describe("cutting", () => {
  it("scales the drawing to the piece's size and clears what is outside its outline", async () => {
    const cut = normalOf(await CUT_STEP.run(workOf(TOKEN, blankPicture(300, 300, [120, 60, 30, 255])), say));
    expect([cut.width, cut.height]).toEqual([TOKEN.width, TOKEN.height]);
    expect(pixelAt(cut, 0, 0)[3]).toBe(0);
    expect(pixelAt(cut, 16, 16)).toEqual([120, 60, 30, 255]);
  });
});

describe("seamless edges", () => {
  it("shortens the run between the borders and makes its end run into its start", () => {
    const picture = stripes(40, 2);
    const border = 5;
    const seamless = repeatingAcross(picture, border);
    const run = picture.width - 2 * border;
    const blend = Math.round(run / 4);
    expect(seamless.width).toBe(picture.width - blend);
    expect(pixelAt(seamless, 0, 0)).toEqual(pixelAt(picture, 0, 0));
    expect(pixelAt(seamless, seamless.width - 1, 1)).toEqual(pixelAt(picture, picture.width - 1, 1));
    const start = pixelAt(seamless, border, 0)[0];
    const end = pixelAt(seamless, seamless.width - border - 1, 0)[0];
    expect(start - end).toBe(4);
  });

  it("does the same down the picture, and leaves a run too short to blend", () => {
    const tall = drawn(3, 40, (_x, y) => [y, y, y, 255]);
    expect(repeatingDown(tall, 5).height).toBe(32);
    const short = stripes(12, 2);
    expect(repeatingAcross(short, 5)).toBe(short);
  });

  it("works on every look of a piece cut into nine parts, and passes other pieces through", async () => {
    const work = workOf(FRAME, stripes(FRAME.width, FRAME.height));
    const seamless = normalOf(await SEAMLESS_STEP.run(work, say));
    expect(seamless.width).toBeLessThan(FRAME.width);
    expect(seamless.height).toBeLessThan(FRAME.height);
    const token = workOf(TOKEN, stripes(32, 32));
    expect(await SEAMLESS_STEP.run(token, say)).toBe(token);
  });
});

describe("recolouring", () => {
  it("gives each pixel the hue of the palette colour nearest to it, at its own lightness, keeping alpha", async () => {
    const colours: readonly Rgba[] = [[170, 70, 50, 255], [40, 30, 30, 255], [90, 90, 90, 0]];
    const picture = drawn(3, 1, (x) => colours[x] ?? [0, 0, 0, 0]);
    const recoloured = normalOf(await RECOLOUR_STEP.run(workOf(FRAME, picture), say));
    for (const [x, nearest] of [[0, "#a04030"], [1, "#201010"]] as const) {
      const [lightness, a, b] = labOf(pixelAt(recoloured, x, 0));
      const own = labOf(pixelAt(picture, x, 0));
      const target = labOf(colourOf(nearest));
      expect(lightness).toBeCloseTo(own[0], 0);
      expect(a).toBeCloseTo(target[1], 0);
      expect(b).toBeCloseTo(target[2], 0);
    }
    expect(pixelAt(recoloured, 2, 0)[3]).toBe(0);
  });

  it("writes text in the palette colour that stands out most from the piece's middle", async () => {
    const lightMiddle = drawn(30, 30, (x, y) => (x > 5 && x < 24 && y > 5 && y < 24 ? [250, 250, 250, 255] : [0, 0, 0, 255]));
    const work = await RECOLOUR_STEP.run(workOf({ ...FRAME, border: 6 }, lightMiddle), say);
    const middle = pixelAt(normalOf(work), 15, 15);
    expect(work.ink).toBe("#201010");
    for (const colour of PALETTE) expect(contrast(colourOf(work.ink ?? ""), middle)).toBeGreaterThanOrEqual(contrast(colourOf(colour), middle));
  });

  it("reads the ink against the whole piece when its middle is clear, or takes the first colour when all is clear", async () => {
    const ringOnly = drawn(30, 30, (x, y) => (x > 5 && x < 24 && y > 5 && y < 24 ? [0, 0, 0, 0] : [10, 10, 10, 255]));
    expect((await RECOLOUR_STEP.run(workOf({ ...FRAME, border: 6 }, ringOnly), say)).ink).toBe("#f0e0c0");
    expect((await RECOLOUR_STEP.run(workOf(FRAME, blankPicture(4, 4)), say)).ink).toBe(PALETTE[0]);
  });

  it("refuses a palette of fewer than two colours", () => {
    expect(() => paletteOf(["#000000"])).toThrow();
  });
});

describe("other looks", () => {
  it("makes a lighter look under the pointer, a darker one pressed and a grey one when it can't be used", async () => {
    const colour: Rgba = [180, 60, 40, 200];
    const work = await STATES_STEP.run(workOf(BUTTON, blankPicture(4, 4, colour)), say);
    expect([...work.pictures.keys()]).toEqual([NORMAL, "hover", "pressed", "disabled"]);
    const look = (name: string) => pixelAt(work.pictures.get(name) ?? blankPicture(1, 1), 0, 0);
    expect(lightness(look("hover"))).toBeGreaterThan(lightness(colour));
    expect(lightness(look("pressed"))).toBeLessThan(lightness(colour));
    const [r, g, b] = look("disabled");
    expect(Math.max(r, g, b) - Math.min(r, g, b)).toBeLessThan(colour[0] - colour[2]);
    for (const name of ["hover", "pressed", "disabled"]) expect(look(name)[3]).toBe(200);
  });

  it("makes none for a piece that has no other looks", async () => {
    expect([...(await STATES_STEP.run(workOf(FRAME, blankPicture(2, 2)), say)).pictures.keys()]).toEqual([NORMAL]);
  });

  it("needs a picture to start from", async () => {
    await expect(STATES_STEP.run(workOf(FRAME), say)).rejects.toThrow();
  });
});
