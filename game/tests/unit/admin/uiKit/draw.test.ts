import { describe, expect, it } from "vitest";
import type { AiJobs, AiRequest, AiResult } from "../../../../admin/ai/aiJobs.ts";
import { normalOf } from "../../../../admin/lootingHell/uiKit/kitStep.ts";
import { blankPicture, drawn } from "../../../../admin/lootingHell/uiKit/picture.ts";
import type { Picture, Rgba } from "../../../../admin/lootingHell/uiKit/picture.ts";
import type { PictureFiles } from "../../../../admin/lootingHell/uiKit/pictureFiles.ts";
import { DRAW_MODEL, drawPrompt, drawSeed, drawStep, drawnSize } from "../../../../admin/lootingHell/uiKit/steps/drawStep.ts";
import { ARROW, BUTTON, CROSSHAIR, HAND, SEAL, SHEET, STYLE, SWORD, workOf } from "./support.ts";

const BLACK: Rgba = [0, 0, 0, 255];
const WHITE: Rgba = [255, 255, 255, 255];
/** A piece of one colour in the middle of a ground of another. */
const pieceOn = (ground: Rgba, piece: Rgba): Picture => drawn(40, 40, (x, y) => (x >= 10 && x < 30 && y >= 10 && y < 30 ? piece : ground));

/** AI that answers its jobs in turn with the pictures or results given, keeping what it was asked. */
class FakeAi implements AiJobs, PictureFiles {
  readonly asked: AiRequest[] = [];
  private readonly answers: readonly (Picture | AiResult | null)[];
  constructor(answers: readonly (Picture | AiResult | null)[]) {
    this.answers = answers;
  }
  run(request: AiRequest): Promise<readonly AiResult[]> {
    const index = this.asked.push(request) - 1;
    const answer = this.answers[index] ?? null;
    if (answer === null) return Promise.resolve([]);
    return Promise.resolve(["pixels" in answer ? { files: [String(index)], output: null, seed: 1 } : answer]);
  }
  read(path: string): Promise<Picture> {
    const answer = this.answers[Number(path)];
    return answer && "pixels" in answer ? Promise.resolve(answer) : Promise.reject(new Error("no such picture"));
  }
  write(): Promise<void> {
    return Promise.reject(new Error("nothing is written"));
  }
}

const say = () => undefined;
const run = (ai: FakeAi, component = SHEET) => drawStep(ai, ai, (input) => JSON.stringify(input)).run(workOf(component), say);
const groundAsked = (request: AiRequest | undefined) => /pure (\w+) background/.exec(JSON.stringify(request))?.[1];

describe("drawing a piece", () => {
  it("asks AI for the piece alone on black, and takes a pale one at once", async () => {
    const parchment = pieceOn(BLACK, [200, 190, 160, 255]);
    const ai = new FakeAi([parchment]);
    expect(normalOf(await run(ai))).toBe(parchment);
    expect(ai.asked).toHaveLength(1);
    expect(ai.asked[0]).toMatchObject({ kind: "image.generate", model: DRAW_MODEL, todos: [{ input: { ...drawnSize(SHEET), seed: drawSeed(workOf(SHEET)) } }] });
    expect(groundAsked(ai.asked[0])).toBe("black");
  });

  it("draws a piece too dark to be told from black again on white, under a key of its own", async () => {
    const onWhite = pieceOn(WHITE, [30, 20, 20, 255]);
    const ai = new FakeAi([pieceOn(BLACK, [30, 20, 20, 255]), onWhite]);
    expect(normalOf(await run(ai))).toBe(onWhite);
    expect(ai.asked.map(groundAsked)).toEqual(["black", "white"]);
    expect(new Set(ai.asked.map(({ key }) => key)).size).toBe(2);
  });

  it("looks for what is laid round things beside its empty middle, and takes a pale one at once", async () => {
    const ring = drawn(200, 200, (x, y) => (Math.abs(Math.hypot(x - 100, y - 100) - 60) < 10 ? [200, 190, 160, 255] : BLACK));
    const ai = new FakeAi([ring]);
    expect(normalOf(await run(ai, CROSSHAIR))).toBe(ring);
    expect(ai.asked).toHaveLength(1);
  });

  it("keeps the drawing that stands out most when none does well", async () => {
    const better = pieceOn(BLACK, [30, 30, 30, 255]);
    expect(normalOf(await run(new FakeAi([better, blankPicture(40, 40, WHITE)])))).toBe(better);
  });

  it("fails when AI fails or draws nothing", async () => {
    for (const answer of [{ failed: "out of memory" }, null, { files: [], output: null, seed: 1 }]) await expect(run(new FakeAi([answer]))).rejects.toThrow();
  });

  it("tells AI the material, the shape and the mood, and the note on what isn't right when there is one", () => {
    const prompt = drawPrompt(workOf(BUTTON), "black");
    for (const words of [STYLE.material, "a long low rectangle", STYLE.mood]) expect(prompt).toContain(words);
    const noted = drawPrompt(workOf(BUTTON, undefined, STYLE, { note: "more rusty metal.", variation: 0 }), "black");
    expect(noted).toContain("more rusty metal");
    expect(drawPrompt(workOf(BUTTON, undefined, STYLE, { note: "  ", variation: 0 }), "black")).toBe(prompt);
  });

  it("asks for room to write on wherever that is written on, and not on what points at things", () => {
    const asksForRoom = (component = SHEET) => drawPrompt(workOf(component), "black").includes("free to write on");
    expect([SHEET, BUTTON, SEAL, ARROW, HAND].map(asksForRoom)).toEqual([true, true, true, false, false]);
  });

  it("asks for no hands in the picture, unless the piece is one", async () => {
    const leftOut = async (component = SHEET) => {
      const ai = new FakeAi([pieceOn(BLACK, WHITE)]);
      await run(ai, component);
      const { negativePrompt } = ai.asked[0]!.todos[0]!.input as { negativePrompt: string };
      return negativePrompt.split(", ");
    };
    const [sheets, hands] = [await leftOut(), await leftOut(HAND)];
    expect(sheets).toContain("hands");
    expect(hands).toEqual(sheets.filter((thing) => thing !== "hands"));
  });

  it("draws the same piece of the same warband from the same seed, and other pieces and tries from others", () => {
    const seedOf = (component = SHEET, seed = STYLE.seed, variation = 0) => drawSeed(workOf(component, undefined, { ...STYLE, seed }, { note: "", variation }));
    expect(seedOf()).toBe(seedOf());
    expect(new Set([seedOf(), seedOf(BUTTON), seedOf(SHEET, 8), ...[1, 2, 3, 4].map((variation) => seedOf(SHEET, STYLE.seed, variation))]).size).toBe(7);
  });

  it("draws pieces that only their dye tells apart once, for all of them", async () => {
    const dyed = ["#ac7a2e", "#263c4e"].map((dye, index) => ({ ...BUTTON, id: `button-${index}`, dye }));
    const strip = pieceOn(BLACK, [200, 190, 160, 255]);
    const ai = new FakeAi([strip, strip]);
    for (const component of dyed) await run(ai, component);
    expect(ai.asked[1]).toEqual(ai.asked[0]);
  });

  it("draws each of what points at things by itself, though two light up in one colour", () => {
    expect(drawSeed(workOf(SWORD))).not.toBe(drawSeed(workOf(CROSSHAIR)));
  });

  it("draws at about a million pixels, in the piece's shape with ground all round it", () => {
    for (const component of [SHEET, BUTTON, SEAL]) {
      const { width, height } = drawnSize(component);
      const scale = Math.min(width / component.width, height / component.height);
      expect(width * height).toBeLessThan(1_200_000);
      expect(width).toBeGreaterThan(component.width * scale * 0.99);
      expect(Math.max(width, height)).toBeLessThanOrEqual(1536);
      expect([width % 64, height % 64]).toEqual([0, 0]);
    }
    expect(drawnSize(BUTTON).width).toBeGreaterThan(drawnSize(BUTTON).height * 2);
    expect(drawnSize(SEAL).width).toBe(drawnSize(SEAL).height);
  });
});
