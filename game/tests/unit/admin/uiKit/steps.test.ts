import { describe, expect, it } from "vitest";
import { NORMAL, normalOf } from "../../../../admin/lootingHell/uiKit/kitStep.ts";
import { blankPicture, drawn, pixelAt } from "../../../../admin/lootingHell/uiKit/picture.ts";
import type { Picture, Rgba } from "../../../../admin/lootingHell/uiKit/picture.ts";
import { BRIGHTEN_STEP } from "../../../../admin/lootingHell/uiKit/steps/brightenStep.ts";
import { CUT_OUT_STEP, cutOut } from "../../../../admin/lootingHell/uiKit/steps/cutOutStep.ts";
import { DYE_STEP, dyed } from "../../../../admin/lootingHell/uiKit/steps/dyeStep.ts";
import { EDGE_ROOM, EDGE_STEP } from "../../../../admin/lootingHell/uiKit/steps/edgeStep.ts";
import { FIT_STEP } from "../../../../admin/lootingHell/uiKit/steps/fitStep.ts";
import { FIT_WHOLE_STEP } from "../../../../admin/lootingHell/uiKit/steps/fitWholeStep.ts";
import { INK_STEP, ON_DARK, ON_PALE } from "../../../../admin/lootingHell/uiKit/steps/inkStep.ts";
import { SHADOW_ROOM, SHADOW_STEP } from "../../../../admin/lootingHell/uiKit/steps/shadowStep.ts";
import { STATES_STEP } from "../../../../admin/lootingHell/uiKit/steps/statesStep.ts";
import { uiKitSteps } from "../../../../admin/lootingHell/uiKit/uiKitSteps.ts";
import { ARROW, BUTTON, CROSSHAIR, HAND, SEAL, SHEET, SWORD, workOf } from "./support.ts";

const say = () => undefined;
const lightness = (colour: Rgba) => colour[0] + colour[1] + colour[2];
const alphaAt = (picture: Picture, x: number, y: number) => pixelAt(picture, x, y)[3];

describe("cutting the piece out", () => {
  const PARCHMENT: Rgba = [190, 180, 150, 255];
  /** A sheet from 20 to 80 across and 30 to 70 down with a tear in its top edge, a dark hole in its middle and a speck beside it. */
  const torn = (ground: Rgba, around: (x: number, y: number) => Rgba | null = () => null) =>
    drawn(100, 100, (x, y) => {
      const isTear = x >= 45 && x < 55 && y < 40;
      const isHole = Math.hypot(x - 50, y - 55) < 4;
      if (x >= 20 && x < 80 && y >= 30 && y < 70 && !isTear) return isHole ? [2, 2, 2, 255] : PARCHMENT;
      return Math.hypot(x - 8, y - 90) < 3 ? PARCHMENT : (around(x, y) ?? ground);
    });

  it.each([["black", [0, 0, 0, 255]], ["white", [255, 255, 255, 255]]] as const)("follows its torn outline on %s, cropped to it, and leaves the specks beside it out", (_name, ground) => {
    const piece = cutOut(torn(ground));
    if (!piece) throw new Error("nothing was cut out");
    expect(piece.width).toBeGreaterThan(52);
    expect(piece.width).toBeLessThanOrEqual(60);
    expect(piece.height).toBeLessThanOrEqual(40);
    const middle = Math.floor(piece.width / 2);
    expect(alphaAt(piece, middle, 2)).toBe(0);
    expect(alphaAt(piece, 10, 5)).toBe(255);
    expect(alphaAt(piece, middle, piece.height - 6)).toBe(255);
  });

  it("keeps what is dark inside the piece, as only the ground joined to the edge goes", () => {
    const piece = cutOut(torn([0, 0, 0, 255]));
    const holes = piece ? Array.from({ length: piece.height }, (_, y) => pixelAt(piece, Math.floor(piece.width / 2), y)).filter((colour) => colour[0] < 10 && colour[3] === 255) : [];
    expect(holes.length).toBeGreaterThan(4);
  });

  it("takes the ground out of the middle of what is laid round things too", async () => {
    const ring = drawn(100, 100, (x, y) => (Math.abs(Math.hypot(x - 50, y - 50) - 30) < 8 ? PARCHMENT : [0, 0, 0, 255]));
    const cutBy = async (component: typeof SEAL) => normalOf(await CUT_OUT_STEP.run(workOf(component, ring), say));
    const [hollow, whole] = [await cutBy(CROSSHAIR), await cutBy(SEAL)];
    const middle = Math.floor(hollow.width / 2);
    expect(alphaAt(hollow, middle, middle)).toBe(0);
    expect(alphaAt(hollow, middle, 6)).toBe(255);
    expect(alphaAt(whole, middle, middle)).toBe(255);
  });

  it("keeps a shadow nearly as black as the ground that runs out to the sheet's edge", () => {
    const shadow: Rgba = [9, 9, 10, 255];
    const inShadow = (x: number, y: number) => x >= 24 && x < 32 && y >= 50 && y < 70;
    const sheet = torn([0, 0, 0, 255]);
    const piece = cutOut(drawn(sheet.width, sheet.height, (x, y) => (inShadow(x, y) ? shadow : pixelAt(sheet, x, y))));
    const kept = piece ? Array.from({ length: piece.width * piece.height }, (_, index) => pixelAt(piece, index % piece.width, Math.floor(index / piece.width))).filter((colour) => colour[2] === shadow[2] && colour[3] === 255) : [];
    expect(kept.length).toBeGreaterThan(60);
  });

  it("takes the grey shadow a piece throws on white for ground", () => {
    const shaded = cutOut(torn([255, 255, 255, 255], (x, y) => (x >= 18 && x < 90 && y >= 68 && y < 78 ? [170, 170, 172, 255] : null)));
    expect(shaded?.height).toBeLessThanOrEqual(40);
  });

  it("keeps a drawing whole when it has no plain ground round the piece or nothing on it, and says so", async () => {
    const busy = drawn(40, 40, (x, y) => ((x + y) % 2 === 0 ? [0, 0, 0, 255] : [255, 255, 255, 255]));
    for (const drawing of [busy, blankPicture(40, 40, [110, 110, 110, 255])]) {
      const lines: string[] = [];
      const work = workOf(SHEET, drawing);
      expect(await CUT_OUT_STEP.run(work, (line) => lines.push(line))).toBe(work);
      expect(lines).toHaveLength(1);
    }
  });
});

describe("fitting", () => {
  it("scales the piece to its component's size", async () => {
    const fitted = normalOf(await FIT_STEP.run(workOf(SEAL, blankPicture(300, 280, [120, 60, 30, 255])), say));
    expect([fitted.width, fitted.height]).toEqual([SEAL.width, SEAL.height]);
    expect(pixelAt(fitted, 16, 16)).toEqual([120, 60, 30, 255]);
  });
});

describe("dyeing", () => {
  const RIVET: Rgba = [40, 30, 25, 255];
  const BLUE: Rgba = [38, 60, 78, 255];
  /** A strip of this material with a dark rivet near its left end, a lighter crease beyond it and clear corners. */
  const strip = (paper: Rgba) =>
    drawn(60, 12, (x, y) => {
      if ((x === 0 || x === 59) && (y === 0 || y === 11)) return [0, 0, 0, 0];
      if (Math.hypot(x - 6, y - 6) < 3) return RIVET;
      return x === 12 ? (paper.map((channel, index) => (index < 3 ? channel * 1.15 : channel)) as unknown as Rgba) : paper;
    });
  const hueOf = ([r, g, b]: Rgba) => [r / b, g / b];

  it("gives what the piece is made of the dye, whatever it was, and leaves what fixes it", () => {
    for (const paper of [[175, 157, 129, 255], [110, 90, 60, 255]] as const) {
      const piece = dyed(strip(paper), BLUE);
      const plain = pixelAt(piece, 30, 6);
      expect(hueOf(plain)[0]).toBeCloseTo(BLUE[0] / BLUE[2], 1);
      expect(lightness(plain)).toBeCloseTo(lightness(BLUE), -1);
      const rivet = pixelAt(piece, 6, 6);
      expect(rivet[0]).toBeGreaterThan(rivet[2]);
      expect(lightness(rivet)).toBeLessThan(lightness(plain));
      expect(alphaAt(piece, 0, 0)).toBe(0);
    }
  });

  it("lets the creases show through", () => {
    const piece = dyed(strip([175, 157, 129, 255]), BLUE);
    expect(lightness(pixelAt(piece, 12, 6))).toBeGreaterThan(lightness(pixelAt(piece, 30, 6)));
  });

  it("leaves a piece whose component has no dye, and one with nothing in its middle", async () => {
    const work = workOf(BUTTON, strip([175, 157, 129, 255]));
    expect(await DYE_STEP.run(work, say)).toBe(work);
    const empty = blankPicture(8, 8);
    expect(normalOf(await DYE_STEP.run(workOf({ ...BUTTON, dye: "#263c4e" }, empty), say))).toBe(empty);
  });
});

describe("what to write in", () => {
  it("is dark on a pale piece and pale on a dark one, by its middle alone", async () => {
    const framed = (middle: Rgba, rim: Rgba) => drawn(40, 40, (x, y) => (x > 7 && x < 32 && y > 7 && y < 32 ? middle : rim));
    expect((await INK_STEP.run(workOf(SHEET, framed([200, 190, 160, 255], [10, 10, 10, 255])), say)).colours).toEqual({ paper: "#c8bea0", ...ON_PALE });
    expect((await INK_STEP.run(workOf(SHEET, framed([90, 16, 12, 255], [240, 240, 240, 255])), say)).colours).toEqual({ paper: "#5a100c", ...ON_DARK });
    expect((await INK_STEP.run(workOf(SHEET, blankPicture(8, 8)), say)).colours).toEqual({ paper: null, ...ON_DARK });
  });
});

describe("other looks", () => {
  it("makes a lighter look under the pointer, a darker one pressed and a faded one when it can't be used, still of its own colour", async () => {
    const colour: Rgba = [180, 60, 40, 200];
    const work = await STATES_STEP.run(workOf(BUTTON, blankPicture(4, 4, colour)), say);
    expect([...work.pictures.keys()]).toEqual([NORMAL, "hover", "pressed", "disabled"]);
    const look = (name: string) => pixelAt(work.pictures.get(name) ?? blankPicture(1, 1), 0, 0);
    expect(lightness(look("hover"))).toBeGreaterThan(lightness(colour));
    expect(look("hover")[0] / look("hover")[2]).toBeCloseTo(colour[0] / colour[2], 1);
    expect(lightness(look("pressed"))).toBeLessThan(lightness(colour));
    const [r, g, b] = look("disabled");
    expect(Math.max(r, g, b) - Math.min(r, g, b)).toBeLessThan(colour[0] - colour[2]);
    expect(r).toBeGreaterThan(1.5 * Math.max(g, b));
    for (const name of ["hover", "pressed", "disabled"]) expect(look(name)[3]).toBe(200);
  });

  it("makes none for a piece that has no other looks", async () => {
    expect([...(await STATES_STEP.run(workOf(SHEET, blankPicture(2, 2)), say)).pictures.keys()]).toEqual([NORMAL]);
  });

  it("needs a picture to start from", async () => {
    await expect(STATES_STEP.run(workOf(SHEET), say)).rejects.toThrow();
  });
});

describe("the shadow", () => {
  it("lies under the piece in a margin round every look, falls below it and fades out before the picture ends", async () => {
    const piece = blankPicture(60, 40, [200, 190, 160, 255]);
    const work = await SHADOW_STEP.run({ ...workOf(BUTTON, piece), pictures: new Map([[NORMAL, piece], ["hover", piece]]) }, say);
    expect(work.margin).toBe(SHADOW_ROOM);
    for (const picture of work.pictures.values()) {
      expect([picture.width, picture.height]).toEqual([60 + 2 * SHADOW_ROOM, 40 + 2 * SHADOW_ROOM]);
      expect(pixelAt(picture, SHADOW_ROOM, SHADOW_ROOM)).toEqual([200, 190, 160, 255]);
      const middle = SHADOW_ROOM + 30;
      const [above, below] = [alphaAt(picture, middle, SHADOW_ROOM - 3), alphaAt(picture, middle, SHADOW_ROOM + 42)];
      expect(below).toBeGreaterThan(above);
      expect(lightness(pixelAt(picture, middle, SHADOW_ROOM + 42))).toBe(0);
      expect(below).toBeLessThan(255);
      expect(alphaAt(picture, middle, picture.height - 1)).toBeLessThan(6);
      expect(alphaAt(picture, 0, middle)).toBe(0);
    }
  });
});

describe("a cursor's steps", () => {
  it("are its own, as nothing is written on it, and a sheet's stay as they were", () => {
    const refused = () => Promise.reject(new Error("no AI here"));
    const stepsFor = uiKitSteps({ run: refused }, { read: refused, write: refused }, String);
    const ids = (component = SHEET) => stepsFor(component).map(({ id }) => id);
    expect(ids(ARROW)).toEqual(["draw", "cut-out", "fit", "brighten", "edge"]);
    expect(ids(HAND)).toEqual(ids(ARROW));
    expect(ids(BUTTON)).toEqual(ids(SHEET));
    expect(ids(SHEET)).toEqual(expect.arrayContaining(["ink", "states", "shadow"]));
  });

  it.each([["tall", 30, 60], ["wide", 80, 20], ["small", 6, 9]])("fit a %s one into its room whole, in the shape it was drawn in, with space left for its edge", async (_shape, width, height) => {
    const fitted = normalOf(await FIT_WHOLE_STEP.run(workOf(ARROW, blankPicture(width, height, [90, 60, 40, 255])), say));
    expect(Math.max(fitted.width, fitted.height)).toBe(ARROW.width - 2 * EDGE_ROOM);
    expect(Math.abs(fitted.width / fitted.height - width / height)).toBeLessThan(0.15);
  });

  it("make a dark one light enough to be found on a dark scene, still of its own colour, and leave a pale one's lightness", async () => {
    const brightened = async (colour: Rgba) => pixelAt(normalOf(await BRIGHTEN_STEP.run(workOf(ARROW, drawn(8, 8, (x) => (x < 4 ? colour : [0, 0, 0, 0]))), say)), 0, 0);
    const dark: Rgba = [60, 40, 20, 255];
    const lit = await brightened(dark);
    expect(lightness(lit)).toBeGreaterThan(2 * lightness(dark));
    expect(lit[0]).toBeGreaterThan(lit[1]);
    expect(lit[1]).toBeGreaterThan(lit[2]);
    expect(lightness(await brightened([200, 200, 200, 255]))).toBeCloseTo(600, -1);
  });

  it("give it a dark edge, and over what can be clicked a gold one that glows, and say where it points", async () => {
    const WOOD: Rgba = [150, 110, 70, 255];
    // A triangle whose point is in the upper left, as an arrow's.
    const piece = drawn(24, 30, (x, y) => (x <= y && x < 20 ? WOOD : [0, 0, 0, 0]));
    const work = await EDGE_STEP.run(workOf(ARROW, piece), say);
    expect([...work.pictures.keys()]).toEqual([NORMAL, "hover"]);
    const [plain, lit] = [work.pictures.get(NORMAL)!, work.pictures.get("hover")!];
    expect([plain.width, plain.height]).toEqual([24 + 2 * EDGE_ROOM, 30 + 2 * EDGE_ROOM]);
    expect(work.tip).toEqual({ x: EDGE_ROOM, y: EDGE_ROOM });
    const inside = [EDGE_ROOM + 5, EDGE_ROOM + 20] as const;
    const beside = [EDGE_ROOM - 2, EDGE_ROOM + 20] as const;
    expect(pixelAt(plain, ...inside)).toEqual(WOOD);
    expect(pixelAt(lit, ...inside)).toEqual(WOOD);
    expect(lightness(pixelAt(plain, ...beside))).toBeLessThan(60);
    expect(lightness(pixelAt(lit, ...beside))).toBeGreaterThan(450);
    expect(alphaAt(lit, 0, EDGE_ROOM + 20)).toBeGreaterThan(alphaAt(plain, 0, EDGE_ROOM + 20));
  });

  it("light it up in its component's own colour where it has one, and have what is laid round things point with its middle", async () => {
    const piece = blankPicture(20, 20, [150, 110, 70, 255]);
    const [sword, crosshair] = [await EDGE_STEP.run(workOf(SWORD, piece), say), await EDGE_STEP.run(workOf(CROSSHAIR, piece), say)];
    const [r, g, b] = pixelAt(sword.pictures.get("hover")!, EDGE_ROOM - 2, EDGE_ROOM + 10);
    expect(r).toBeGreaterThan(200);
    expect(Math.max(g, b)).toBeLessThan(20);
    expect(sword.tip).toEqual({ x: EDGE_ROOM, y: EDGE_ROOM });
    expect(crosshair.tip).toEqual({ x: EDGE_ROOM + 10, y: EDGE_ROOM + 10 });
  });

  it("make no lit one where the component has none", async () => {
    expect([...(await EDGE_STEP.run(workOf({ ...ARROW, states: [] }, blankPicture(4, 4, [9, 9, 9, 255])), say)).pictures.keys()]).toEqual([NORMAL]);
  });
});
