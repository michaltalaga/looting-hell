import { describe, expect, it } from "vitest";
import type { AiJobs, AiRequest, AiResult } from "../../../../admin/ai/aiJobs.ts";
import { NORMAL, normalOf } from "../../../../admin/lootingHell/uiKit/kitStep.ts";
import { blankPicture } from "../../../../admin/lootingHell/uiKit/picture.ts";
import type { Picture } from "../../../../admin/lootingHell/uiKit/picture.ts";
import type { PictureFiles } from "../../../../admin/lootingHell/uiKit/pictureFiles.ts";
import { REDRAW_MODEL, redrawPrompt, redrawSeed, redrawStep } from "../../../../admin/lootingHell/uiKit/steps/redrawStep.ts";
import { BUTTON, FRAME, STYLE, TOKEN, workOf } from "./support.ts";

const DRAWN = blankPicture(3, 3, [1, 2, 3, 255]);

/** Pictures kept in memory by path. */
class MemoryPictures implements PictureFiles {
  readonly written = new Map<string, Picture>();
  read(path: string): Promise<Picture> {
    return Promise.resolve(path.endsWith("drawn.png") ? DRAWN : (this.written.get(path) ?? blankPicture(1, 1)));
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

const say = () => undefined;
const key = (input: unknown) => `key-${JSON.stringify(input).length}`;

describe("the redraw", () => {
  it("asks AI to edit the guide, with the concept art as the style's reference, and takes the picture it draws", async () => {
    const ai = new FakeAi([{ files: ["/loot/drawn.png"], output: null, seed: 1 }]);
    const files = new MemoryPictures();
    const work = workOf(FRAME, blankPicture(64, 32), { ...STYLE, conceptArt: "/sources/concept.jpg" });
    const done = await redrawStep(ai, files, key).run(work, say);
    expect(normalOf(done)).toBe(DRAWN);
    const [request] = ai.asked;
    expect(request?.kind).toBe("image.edit");
    expect(request?.model).toBe(REDRAW_MODEL);
    const [todo] = request?.todos ?? [];
    expect(todo?.files?.[1]).toBe("/sources/concept.jpg");
    expect(files.written.get(todo?.files?.[0] ?? "")?.width).toBe(64);
    expect(todo?.input).toMatchObject({ width: 64, height: 32, seed: redrawSeed(work) });
  });

  it("goes without a reference when the theme has no concept art", async () => {
    const ai = new FakeAi([{ files: ["/loot/drawn.png"], output: null, seed: 1 }]);
    await redrawStep(ai, new MemoryPictures(), key).run(workOf(TOKEN, blankPicture(8, 8)), say);
    expect(ai.asked[0]?.todos[0]?.files).toHaveLength(1);
  });

  it("fails when AI fails or draws nothing", async () => {
    const work = workOf(FRAME, blankPicture(8, 8));
    for (const results of [[{ failed: "out of memory" }], [], [{ files: [], output: null, seed: 1 }]]) {
      await expect(redrawStep(new FakeAi(results), new MemoryPictures(), key).run(work, say)).rejects.toThrow();
    }
  });

  it("tells AI the piece, the theme's style words and the layout to keep", () => {
    const prompt = redrawPrompt(workOf(BUTTON));
    expect(prompt).toContain("a button for");
    expect(prompt).toContain("ink lines, patched cloth");
    expect(redrawPrompt(workOf(TOKEN, undefined, { ...STYLE, styleWords: [] }))).not.toContain("In this style");
    expect(redrawPrompt(workOf({ ...TOKEN, scaling: "fixed" }))).not.toBe(redrawPrompt(workOf(TOKEN)));
  });

  it("draws the same piece of the same theme from the same seed, and other pieces from others", () => {
    expect(redrawSeed(workOf(FRAME))).toBe(redrawSeed(workOf(FRAME)));
    expect(redrawSeed(workOf(FRAME))).not.toBe(redrawSeed(workOf(BUTTON)));
    expect(redrawSeed(workOf(FRAME, undefined, { ...STYLE, seed: 8 }))).not.toBe(redrawSeed(workOf(FRAME)));
  });

  it("puts the note on what isn't right into what AI is told, and draws each try from a seed of its own", () => {
    const noted = redrawPrompt(workOf(BUTTON, undefined, STYLE, { note: "more rusty metal.", variation: 0 }));
    expect(noted).toContain("more rusty metal");
    expect(noted.indexOf("more rusty metal")).toBeLessThan(noted.indexOf("line sketch"));
    expect(redrawPrompt(workOf(BUTTON, undefined, STYLE, { note: "  ", variation: 0 }))).toBe(redrawPrompt(workOf(BUTTON)));
    const seedOf = (variation: number) => redrawSeed(workOf(FRAME, undefined, STYLE, { note: "", variation }));
    expect(seedOf(0)).toBe(redrawSeed(workOf(FRAME)));
    expect(new Set([0, 1, 2, 3, 4].map(seedOf)).size).toBe(5);
    expect(seedOf(3)).toBe(seedOf(3));
  });

  it("needs the guide first", async () => {
    await expect(redrawStep(new FakeAi([]), new MemoryPictures(), key).run({ ...workOf(FRAME), pictures: new Map([["other", DRAWN]]) }, say)).rejects.toThrow();
    expect(NORMAL).toBe("normal");
  });
});
