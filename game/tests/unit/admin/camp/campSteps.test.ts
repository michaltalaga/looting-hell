import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { AiJobs, AiRequest, AiResult } from "../../../../admin/ai/aiJobs.ts";
import type { Blender } from "../../../../admin/blender/blender.ts";
import { NO_STEER } from "../../../../admin/editor/grids.ts";
import { pictureOf, pieceSeed } from "../../../../admin/lootingHell/camp/campStep.ts";
import type { CampWork } from "../../../../admin/lootingHell/camp/campStep.ts";
import { CUT_OUT_STEP, MOST_WIDTH, cutOut } from "../../../../admin/lootingHell/camp/steps/cutOutStep.ts";
import { FIND_PLOTS_STEP, plotsAsPainted } from "../../../../admin/lootingHell/camp/steps/findPlotsStep.ts";
import { GUIDE_STEP, buildingGuide, groundGuide } from "../../../../admin/lootingHell/camp/steps/guideSteps.ts";
import { BUILDING_WIDTH, MESH_MODEL, cleanStep, meshStep } from "../../../../admin/lootingHell/camp/steps/modelSteps.ts";
import { PAINT_MODEL, negativeFor, paintPrompt, paintStep } from "../../../../admin/lootingHell/camp/steps/paintStep.ts";
import { blankPicture, drawn, pixelAt } from "../../../../admin/lootingHell/uiKit/picture.ts";
import type { Picture, Rgba } from "../../../../admin/lootingHell/uiKit/picture.ts";
import type { PictureFiles } from "../../../../admin/lootingHell/uiKit/pictureFiles.ts";
import { HORSESHOE_PLANNER, PLOT_DEPTH } from "../../../../src/presentation/camp/campPlan.ts";

const PLAN = HORSESHOE_PLANNER.plan(["gaping-jaw", "reliquary"]);
const OWNER = { name: "Mad Meg's mob", tagline: "Loot Hell itself.", look: "stolen carts and washing lines." };
const STYLE = { conceptArt: null, styleWords: ["gouache", "ink lines"], seed: 7 };
const GROUND: CampWork = { piece: { kind: "ground", plan: PLAN }, owner: OWNER, style: STYLE, steer: NO_STEER, picture: null, foot: null, model: null };
const JAW: CampWork = { ...GROUND, piece: { kind: "building", id: "gaping-jaw", name: "The Gaping Jaw", kindName: "Gate" } };

const WHITE: Rgba = [255, 255, 255, 255];
const BLACK: Rgba = [0, 0, 0, 255];
const RED: Rgba = [200, 30, 20, 255];
const say = () => undefined;
const key = (input: unknown) => `key-${JSON.stringify(input).length}`;
const blacks = (picture: Picture) => {
  let count = 0;
  for (let index = 0; index < picture.pixels.length; index += 4) if (picture.pixels[index] === 0) count += 1;
  return count;
};

/** Pictures kept in memory by path; any other path reads as the picture given. */
class MemoryPictures implements PictureFiles {
  readonly written = new Map<string, Picture>();
  private readonly other: Picture;
  constructor(other: Picture = blankPicture(2, 2)) {
    this.other = other;
  }
  read(path: string): Promise<Picture> {
    return Promise.resolve(this.written.get(path) ?? this.other);
  }
  write(path: string, picture: Picture): Promise<void> {
    this.written.set(path, picture);
    return Promise.resolve();
  }
}

/** AI that answers every job with the results given, keeping what it was asked. */
class FakeAi implements AiJobs {
  readonly asked: AiRequest[] = [];
  private readonly results: readonly AiResult[];
  constructor(results: readonly AiResult[]) {
    this.results = results;
  }
  run(request: AiRequest): Promise<readonly AiResult[]> {
    this.asked.push(request);
    return Promise.resolve(this.results);
  }
}

let scratch: string;
beforeEach(async () => {
  scratch = await mkdtemp(join(tmpdir(), "camp-steps-"));
});
afterEach(() => rm(scratch, { recursive: true, force: true }));

describe("a camp piece's guide", () => {
  it("sketches the ground's horizon, each plot and the fire's ring in black lines on white, over the camp's plan", () => {
    const size = { width: 224, height: 128 };
    const guide = groundGuide(PLAN, size);
    expect([guide.width, guide.height]).toEqual([224, 128]);
    expect(pixelAt(guide, 100, Math.round(PLAN.horizon * size.height))).toEqual(BLACK);
    const [plot] = PLAN.plots;
    const plotMiddle = { x: Math.round((plot?.x ?? 0) * size.width), y: Math.round((plot?.y ?? 0) * size.height) };
    expect(pixelAt(guide, plotMiddle.x, plotMiddle.y)).toEqual(WHITE);
    const plotEdge = Math.round(plotMiddle.x + ((plot?.width ?? 0) * size.width) / 2);
    expect([plotEdge - 1, plotEdge, plotEdge + 1].some((x) => pixelAt(guide, x, plotMiddle.y)[0] === 0)).toBe(true);
    expect(pixelAt(guide, 0, size.height - 1)).toEqual(WHITE);
  });

  it("gives a building a plain white square, with no plot to paint ground on", () => {
    const guide = buildingGuide({ width: 200, height: 200 });
    expect(blacks(guide)).toBe(0);
    expect(pixelAt(guide, 100, 160)).toEqual(WHITE);
  });

  it("starts the ground from its plan's sketch, and a building from its plot's", async () => {
    const ground = pictureOf(await GUIDE_STEP.run(GROUND, say, scratch));
    const building = pictureOf(await GUIDE_STEP.run(JAW, say, scratch));
    expect(ground.width).toBeGreaterThan(ground.height);
    expect(building.width).toBe(building.height);
    expect(blacks(ground)).toBeGreaterThan(blacks(building));
  });

  it("can't go on from a piece with no picture yet", () => {
    expect(() => pictureOf(GROUND)).toThrow();
  });
});

describe("painting a camp piece", () => {
  it("tells AI what to paint: the warband's camp, its look and style, the plots kept empty, and no people", () => {
    const ground = paintPrompt(GROUND);
    expect(ground).toContain("Mad Meg's mob (Loot Hell itself): stolen carts and washing lines");
    expect(ground).toContain("gouache, ink lines");
    expect(ground).toContain("keep every oval empty");
    expect(ground).not.toContain("second picture");
    const building = paintPrompt({ ...JAW, owner: { name: "Mob", tagline: "", look: "" }, style: { ...STYLE, styleWords: [], conceptArt: "/art.jpg" } });
    expect(building).toContain("The Gaping Jaw, a gate, in the camp of Mob.");
    expect(building).toContain("second picture");
    expect(building).not.toContain("In this style");
    expect(building).not.toContain("Above all");
  });

  it("paints a building with no ground of its own, to stand on any camp's, and leaves the camp's ground as it is", () => {
    expect(paintPrompt(JAW)).toContain("with no ground at all");
    for (const ground of ["ground", "grass", "patch of ground"]) expect(negativeFor(JAW)).toContain(ground);
    expect(negativeFor(GROUND)).not.toContain("grass");
  });

  it("puts the note on what wasn't right above all else, for the ground and a building alike", () => {
    for (const piece of [GROUND, JAW]) expect(paintPrompt({ ...piece, steer: { note: "bare sandy earth, no grass.", variation: 1 } })).toContain("Above all: bare sandy earth, no grass.");
  });

  it("gives every piece a seed of its own from the style's, the same each time", () => {
    expect(pieceSeed(JAW)).toBe(pieceSeed(JAW));
    expect(pieceSeed(JAW)).not.toBe(pieceSeed(GROUND));
    expect(pieceSeed({ ...JAW, style: { ...STYLE, seed: 8 } })).not.toBe(pieceSeed(JAW));
  });

  it("paints each try of a piece anew, and the same try the same again", () => {
    const tries = [1, 2, 3, 4].map((variation) => pieceSeed({ ...JAW, steer: { note: "", variation } }));
    expect(new Set([pieceSeed(JAW), ...tries]).size).toBe(5);
    expect(pieceSeed({ ...JAW, steer: { note: "darker", variation: 2 } })).toBe(tries[1]);
  });

  it("asks AI to paint over the guide, with the concept art as the style's reference, and takes its picture", async () => {
    const painted = blankPicture(3, 3, RED);
    const ai = new FakeAi([{ files: ["/loot/1.png"], output: null, seed: 1 }]);
    const files = new MemoryPictures(painted);
    const guided = await GUIDE_STEP.run({ ...JAW, style: { ...STYLE, conceptArt: "/art.jpg" } }, say, scratch);
    const done = await paintStep(ai, files, key).run(guided, say, scratch);
    expect(done.picture).toBe(painted);
    const [request] = ai.asked;
    expect(request).toMatchObject({ kind: "image.edit", model: PAINT_MODEL, tags: ["camp", "gaping-jaw"] });
    const [todo] = request?.todos ?? [];
    expect(todo?.files?.[1]).toBe("/art.jpg");
    expect(todo?.input).toMatchObject({ width: 1024, height: 1024, seed: pieceSeed(JAW) });
  });

  it("paints the ground without a reference when the style has no concept art", async () => {
    const ai = new FakeAi([{ files: ["/loot/1.png"], output: null, seed: 1 }]);
    await paintStep(ai, new MemoryPictures(), key).run(await GUIDE_STEP.run(GROUND, say, scratch), say, scratch);
    expect(ai.asked[0]?.tags).toEqual(["camp", "ground"]);
    expect(ai.asked[0]?.todos[0]?.files).toHaveLength(1);
  });

  it("fails when the painting fails or makes no picture", async () => {
    const guided = await GUIDE_STEP.run(JAW, say, scratch);
    await expect(paintStep(new FakeAi([{ failed: "no peon" }]), new MemoryPictures(), key).run(guided, say, scratch)).rejects.toThrow();
    await expect(paintStep(new FakeAi([]), new MemoryPictures(), key).run(guided, say, scratch)).rejects.toThrow();
    await expect(paintStep(new FakeAi([{ files: [], output: null, seed: 1 }]), new MemoryPictures(), key).run(guided, say, scratch)).rejects.toThrow();
  });
});

describe("cutting a building out", () => {
  /** A red house on white ground with a red speck apart from it, its foot wider on the left. */
  const painting = drawn(100, 80, (x, y) => {
    if (x >= 20 && x < 70 && y >= 10 && y < 60) return RED;
    if (x >= 10 && x < 40 && y >= 60 && y < 66) return RED;
    if (x === 90 && y === 5) return RED;
    return WHITE;
  });

  it("makes the ground see-through, drops specks apart from it, cuts it to size and finds where its foot stands", () => {
    const { picture, foot } = cutOut(painting);
    expect(picture.width).toBe(60 + 8);
    expect(picture.height).toBe(56 + 8);
    expect(pixelAt(picture, 0, 0)[3]).toBe(0);
    expect(pixelAt(picture, 30, 30)).toEqual(RED);
    expect(foot.y).toBeCloseTo((picture.height - 4) / picture.height, 1);
    expect(foot.x).toBeLessThan(0.5);
  });

  it("finds the ground inside a frame drawn round the picture, and drops the frame", () => {
    const framed = drawn(100, 80, (x, y) => {
      if (x === 1 || y === 1 || x === 98 || y === 78) return BLACK;
      return pixelAt(painting, x, y);
    });
    expect(cutOut(framed).picture.width).toBe(cutOut(painting).picture.width);
  });

  it("keeps the picture no wider than the game needs", () => {
    const wide = drawn(MOST_WIDTH + 200, 40, (x, y) => (x > 2 && x < MOST_WIDTH + 197 && y > 2 && y < 37 ? RED : WHITE));
    expect(cutOut(wide).picture.width).toBe(MOST_WIDTH);
  });

  it("stands a building on its base's middle, not on a low corner off to one side", () => {
    const cornered = drawn(100, 80, (x, y) => {
      if (x >= 20 && x < 70 && y >= 10 && y < 60) return RED;
      if (x >= 20 && x < 26 && y >= 60 && y < 64) return RED;
      return WHITE;
    });
    const { picture, foot } = cutOut(cornered);
    const middle = (45 - 16) / picture.width;
    const corner = (23 - 16) / picture.width;
    expect(Math.abs(foot.x - middle)).toBeLessThan(Math.abs(foot.x - corner) / 3);
    expect(foot.y).toBeCloseTo((picture.height - 4) / picture.height, 1);
  });

  it("fails on a painting that is all ground", () => {
    expect(() => cutOut(blankPicture(10, 10, WHITE))).toThrow();
  });

  it("is a step that leaves the cut-out picture and its foot", async () => {
    const done = await CUT_OUT_STEP.run({ ...JAW, picture: painting }, say, scratch);
    expect(done.picture?.width).toBe(68);
    expect(done.foot).not.toBeNull();
  });
});

describe("finding the ground's plots in its painting", () => {
  const plan = HORSESHOE_PLANNER.plan(["near", "far", "bare"]);
  const size = { width: 448, height: 256 };
  /** Where AI painted the first two plots' ovals: wider than planned, and moved. */
  const painted = plan.plots.slice(0, 2).map((plot) => {
    const across = (plot.width * size.width * 1.2) / 2;
    return { x: plot.x * size.width + across * 0.12, y: plot.y * size.height - across * 0.06, across, down: across * (PLOT_DEPTH - 0.04) };
  });
  const SAND: Rgba = [220, 170, 90, 255];
  const OUTLINE: Rgba = [110, 70, 35, 255];
  /** Sand with a little grain, and a brown outline round each painted oval. */
  const ground = drawn(size.width, size.height, (x, y) => {
    if (painted.some((oval) => Math.abs(Math.hypot((x - oval.x) / oval.across, (y - oval.y) / oval.down) - 1) * oval.down < 1.5)) return OUTLINE;
    const grain = ((x * 7 + y * 13) % 5) * 4;
    return [SAND[0] - grain, SAND[1] - grain, SAND[2] - grain, 255];
  });

  it("moves each plot to the oval painted for it, and leaves one with no oval as planned", () => {
    const plots = plotsAsPainted(ground, plan);
    for (const [index, oval] of painted.entries()) {
      const plot = plots[index];
      expect(plot?.id).toBe(plan.plots[index]?.id);
      expect((plot?.x ?? 0) * size.width).toBeCloseTo(oval.x, 0);
      expect(Math.abs((plot?.y ?? 0) * size.height - oval.y)).toBeLessThan(1.5);
      expect(Math.abs(((plot?.width ?? 0) * size.width) / 2 - oval.across) / oval.across).toBeLessThan(0.04);
    }
    expect(plots[2]).toEqual(plan.plots[2]);
  });

  it("leaves every plot as planned on a painting with no ovals", () => {
    expect(plotsAsPainted(blankPicture(size.width, size.height, SAND), plan)).toEqual(plan.plots);
  });

  it("is a step that gives the ground's plan its plots as painted, and leaves a building alone", async () => {
    const done = await FIND_PLOTS_STEP.run({ ...GROUND, piece: { kind: "ground", plan }, picture: ground }, say, scratch);
    const plots = done.piece.kind === "ground" ? done.piece.plan.plots : [];
    expect(plots.map((plot) => plot.id)).toEqual(["near", "far", "bare"]);
    expect(plots[0]?.width).toBeGreaterThan(plan.plots[0]?.width ?? 1);
    expect(plots[2]).toEqual(plan.plots[2]);
    expect(done.piece.kind === "ground" ? done.piece.plan.fire : null).toEqual(plan.fire);
    expect(done.picture).toBe(ground);
    const building = { ...JAW, picture: ground };
    expect(await FIND_PLOTS_STEP.run(building, say, scratch)).toBe(building);
  });
});

describe("making a building's 3D model", () => {
  const CUT = blankPicture(4, 4, RED);

  it("asks AI for a model of the cut-out picture, then has Blender clean it to a building's width", async () => {
    const ai = new FakeAi([{ files: ["/loot/1.png", "/loot/1.glb"], output: null, seed: 1 }]);
    const files = new MemoryPictures();
    const meshed = await meshStep(ai, files, key).run({ ...JAW, picture: CUT }, say, scratch);
    expect(meshed.model).toBe("/loot/1.glb");
    expect(ai.asked[0]).toMatchObject({ kind: "mesh.generate", model: MESH_MODEL, tags: ["camp", "models", "gaping-jaw"] });
    expect(files.written.get(join(scratch, "mesh", "building.png"))).toBe(CUT);
    const runs: (readonly string[])[] = [];
    const blender: Blender = { run: (script, args) => Promise.resolve(void runs.push([script, ...args])) };
    const cleaned = await cleanStep(blender, "/scripts").run(meshed, say, scratch);
    expect(cleaned.model).toBe(join(scratch, "building.glb"));
    expect(runs).toEqual([["/scripts/clean_model.py", "/loot/1.glb", "building", String(BUILDING_WIDTH), join(scratch, "building.glb")]]);
  });

  it("fails when AI makes no model, and cleans nothing before one is made", async () => {
    const work = { ...JAW, picture: CUT };
    await expect(meshStep(new FakeAi([{ failed: "no peon" }]), new MemoryPictures(), key).run(work, say, scratch)).rejects.toThrow();
    await expect(meshStep(new FakeAi([]), new MemoryPictures(), key).run(work, say, scratch)).rejects.toThrow();
    await expect(meshStep(new FakeAi([{ files: ["/loot/1.png"], output: null, seed: 1 }]), new MemoryPictures(), key).run(work, say, scratch)).rejects.toThrow();
    await expect(cleanStep({ run: () => Promise.resolve() }, "/scripts").run(work, say, scratch)).rejects.toThrow();
  });
});
