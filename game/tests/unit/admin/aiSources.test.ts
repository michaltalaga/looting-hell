import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { AiJobs, AiRequest, AiResult } from "../../../admin/ai/aiJobs.ts";
import { conceptArtDrafter, framedPrompt, framedProp, pictureDrafter, propPictureDrafter } from "../../../admin/lootingHell/sources/aiSources.ts";
import { PICTURE_DRAFTS } from "../../../admin/lootingHell/sources/modelSource.ts";

/** An AI that paints a picture for each todo but the ones it is told fail. */
class PaintingAi implements AiJobs {
  readonly asked: AiRequest[] = [];
  failing = new Set<number>();

  async run(request: AiRequest, folder: string): Promise<readonly AiResult[]> {
    this.asked.push(request);
    return Promise.all(request.todos.map(async (_todo, index): Promise<AiResult> => {
      if (this.failing.has(index)) return { failed: "too dark" };
      const file = join(folder, `${index + 1}-1.png`);
      await writeFile(file, "png");
      return { files: [file], output: null, seed: index };
    }));
  }
}

const counting = () => {
  let seed = 100;
  return () => (seed += 1);
};

describe("pictures drafted from a prompt", () => {
  it("are asked for several at once, each from a seed of its own, of one thing on a plain ground", async () => {
    const ai = new PaintingAi();
    const folder = await mkdtemp(join(tmpdir(), "pictures-"));
    const drafts = await pictureDrafter("parts", ai, counting()).make({ prompt: "a rusty pike." }, folder, () => {});
    const [request] = ai.asked;
    expect(request?.kind).toBe("image.generate");
    expect(request?.tags).toContain("parts");
    const seeds = request?.todos.map((todo) => (todo.input as { seed: number }).seed);
    expect(new Set(seeds).size).toBe(request?.todos.length);
    expect(request?.todos.every((todo) => (todo.input as { prompt: string }).prompt === framedPrompt("a rusty pike"))).toBe(true);
    expect(framedPrompt("a rusty pike.")).toMatch(/^a rusty pike\. \S/);
    expect(drafts.map((draft) => draft.file)).toEqual(request?.todos.map((_todo, index) => join(folder, `${index + 1}-1.png`)));
    expect(drafts[1]?.notes).toMatchObject({ model: request?.model, prompt: framedPrompt("a rusty pike"), seed: seeds?.[1] });
  });

  it("asks again for the same job only with the same seeds, and leaves out pictures that failed, saying so", async () => {
    const ai = new PaintingAi();
    const folder = await mkdtemp(join(tmpdir(), "pictures-"));
    await pictureDrafter("props", ai, () => 5).make({ prompt: "a barrel" }, folder, () => {});
    await pictureDrafter("props", ai, () => 5).make({ prompt: "a barrel" }, folder, () => {});
    await pictureDrafter("props", ai, counting()).make({ prompt: "a barrel" }, folder, () => {});
    const [first, again, other] = ai.asked.map((request) => request.key);
    expect(again).toBe(first);
    expect(other).not.toBe(first);
    ai.failing = new Set([0, 2]);
    const said: string[] = [];
    const drafts = await pictureDrafter("props", ai, counting()).make({ prompt: "a barrel" }, folder, (line) => said.push(line));
    expect(drafts).toHaveLength(ai.asked[0]!.todos.length - 2);
    expect(said).toHaveLength(2);
  });

  it("are drawn for a prop in a frame of their own: chunky, in flat colours, square from the front", async () => {
    const ai = new PaintingAi();
    const folder = await mkdtemp(join(tmpdir(), "pictures-"));
    await propPictureDrafter("props", ai, counting()).make({ prompt: "a gold idol" }, folder, () => {});
    const inputs = ai.asked[0]?.todos.map((todo) => todo.input as { prompt: string });
    expect(inputs?.every((input) => input.prompt === framedProp("a gold idol"))).toBe(true);
    expect(framedProp("a gold idol")).not.toBe(framedPrompt("a gold idol"));
  });

  it("are wide concept art for a warband, drawn from its prompt as written, in bright colours, noting how each was drawn", async () => {
    const ai = new PaintingAi();
    const folder = await mkdtemp(join(tmpdir(), "pictures-"));
    const drafts = await conceptArtDrafter("warbands", ai, counting()).make({ prompt: "a mob of women" }, folder, () => {});
    const [request] = ai.asked;
    const inputs = request?.todos.map((todo) => todo.input as { prompt: string; negativePrompt: string; width: number; height: number; seed: number });
    expect(inputs?.every((input) => input.prompt === "a mob of women" && input.width > input.height && /dull/.test(input.negativePrompt))).toBe(true);
    expect(new Set(inputs?.map((input) => input.seed)).size).toBe(inputs?.length);
    expect(drafts[0]?.notes).toMatchObject({ prompt: "a mob of women", seed: inputs?.[0]?.seed, width: inputs?.[0]?.width });
  });

  it("can't be drafted without a prompt", async () => {
    await expect(pictureDrafter("parts", new PaintingAi()).make({ prompt: " " }, "/nowhere", () => {})).rejects.toThrow();
    expect(PICTURE_DRAFTS.draftFrom({ prompt: "  " })).toHaveProperty("cannot");
    expect(PICTURE_DRAFTS.draftFrom({ prompt: " a pike " })).toEqual({ from: { prompt: "a pike" } });
  });
});
