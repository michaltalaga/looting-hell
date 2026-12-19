import { mkdtemp, readFile, readdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { AiRequest, RunCommand } from "../../../admin/ai/aiJobs.ts";
import { chosenAiJobs, taivernsClient } from "../../../admin/ai/chosenAiJobs.ts";
import { CommandAiJobs, RESULT_FILE } from "../../../admin/ai/commandAiJobs.ts";
import { extensionOf } from "../../../admin/ai/fileKind.ts";
import { TaivernsAiJobs, progressWords, stateWords } from "../../../admin/ai/taivernsAiJobs.ts";
import type { TaivernsLike } from "../../../admin/ai/taivernsAiJobs.ts";

const REQUEST: AiRequest = { kind: "image.generate", model: "painter", todos: [{ input: { prompt: "a pike" } }, { input: { prompt: "a pike" }, files: ["/tmp/ref.png"] }], tags: ["pictures"], key: "pike-1" };
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]);
const GLB = new TextEncoder().encode("glTF\u0002\u0000");
const progress = { stage: "sampling", step: 3, steps: 20, message: null, todo: 2, todos: 4 };

describe("the kind of a file an AI job made", () => {
  it("is told by how its bytes begin", () => {
    expect(extensionOf(PNG)).toBe(".png");
    expect(extensionOf(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe(".jpg");
    expect(extensionOf(new TextEncoder().encode("RIFF\u0000\u0000\u0000\u0000WEBPVP8"))).toBe(".webp");
    expect(extensionOf(new TextEncoder().encode("RIFF\u0000\u0000\u0000\u0000WAVE"))).toBe(".bin");
    expect(extensionOf(GLB)).toBe(".glb");
    expect(extensionOf(new Uint8Array())).toBe(".bin");
  });
});

describe("how a tAIverns job goes, in words", () => {
  it("says why a job waits, that a machine took it, and that it runs", () => {
    expect(stateWords({ state: "queued", waiting: { reason: "noWorkers", position: 1 } })).toContain("machines");
    expect(stateWords({ state: "queued", waiting: { reason: "busy", position: 3 } })).toContain("3");
    expect(stateWords({ state: "queued", waiting: null })).toBeNull();
    expect(stateWords({ state: "leased", waiting: null })).not.toBeNull();
    expect(stateWords({ state: "running", waiting: null })).not.toBeNull();
    expect(stateWords({ state: "succeeded", waiting: null })).toBeNull();
  });

  it("says the stage, the step and the item a worker is on", () => {
    expect(progressWords(progress)).toBe("sampling, step 3 of 20, item 2 of 4");
    expect(progressWords({ ...progress, message: "loading", step: null, todos: 1 })).toBe("loading");
    expect(progressWords({ ...progress, stage: null, steps: null, todo: null })).toBe("Working");
  });
});

/** A tAIvern in memory: it tells a job's events, then gives a picture and a model for the first todo and a failure for the second. */
class FakeTaivern implements TaivernsLike {
  readonly posted: { kind: string; todos: unknown[]; options: unknown }[] = [];
  /** Jobs posted before, by key, that ended without results. */
  readonly endedBadly = new Map<string, string>();
  private told: () => void = () => {};
  private readonly allTold = new Promise<void>((resolve) => (this.told = resolve));

  postTodos(kind: string, todos: { input?: unknown; files?: string[] }[], options: { model: string; tags: string[]; idempotencyKey: string }) {
    this.posted.push({ kind, todos, options });
    return Promise.resolve({
      id: `job-${this.posted.length + 8}`,
      job: { state: this.endedBadly.get(options.idempotencyKey) ?? "queued" },
      results: async () => {
        await this.allTold;
        return [
          { output: { triangles: 10 }, seed: 42, files: ["aaa", "bbb"], error: null },
          { output: null, seed: null, files: [], error: { message: "out of memory" } },
        ];
      },
    });
  }

  async *events() {
    yield { type: "state" as const, job: { state: "queued", waiting: { reason: "noWorkers", position: 1 } } };
    yield { type: "state" as const, job: { state: "queued", waiting: { reason: "noWorkers", position: 1 } } };
    yield { type: "progress" as const, progress };
    this.told();
    yield { type: "end" as const, job: { state: "succeeded", waiting: null } };
  }

  async download(sha256: string, destination: string) {
    await writeFile(destination, sha256 === "aaa" ? PNG : GLB);
  }
}

describe("AI jobs on tAIverns", () => {
  it("posts the job with the project's tag, tells how it goes, and fetches each todo's files named by their kind", async () => {
    const taivern = new FakeTaivern();
    const folder = await mkdtemp(join(tmpdir(), "loot-"));
    const said: string[] = [];
    const results = await new TaivernsAiJobs(() => Promise.resolve(taivern), "my-game").run(REQUEST, folder, (line) => said.push(line));
    expect(taivern.posted).toEqual([{ kind: "image.generate", todos: [{ input: { prompt: "a pike" } }, { input: { prompt: "a pike" }, files: ["/tmp/ref.png"] }], options: { model: "painter", tags: ["my-game", "pictures"], idempotencyKey: "pike-1" } }]);
    expect(said).toEqual([expect.stringContaining("job-9"), stateWords({ state: "queued", waiting: { reason: "noWorkers", position: 1 } }), progressWords(progress)]);
    expect(results).toEqual([{ files: [join(folder, "1-1.png"), join(folder, "1-2.glb")], output: { triangles: 10 }, seed: 42 }, { failed: "out of memory" }]);
    expect((await readdir(folder)).sort()).toEqual(["1-1.png", "1-2.glb"]);
  });

  it("asks again under the next key where the job its key names failed or was cancelled before, never handing an old failure back", async () => {
    const taivern = new FakeTaivern();
    taivern.endedBadly.set("pike-1", "failed");
    taivern.endedBadly.set("pike-1#again-1", "cancelled");
    const folder = await mkdtemp(join(tmpdir(), "loot-"));
    const said: string[] = [];
    expect(await new TaivernsAiJobs(() => Promise.resolve(taivern), "my-game").run(REQUEST, folder, (line) => said.push(line))).toHaveLength(2);
    expect(taivern.posted.map((post) => (post.options as { idempotencyKey: string }).idempotencyKey)).toEqual(["pike-1", "pike-1#again-1", "pike-1#again-2"]);
    expect(said.filter((line) => line.includes("asking again"))).toHaveLength(2);
  });

  it("gives up on work that keeps failing, posting nothing more", async () => {
    const taivern = new FakeTaivern();
    taivern.endedBadly.set("pike-1", "failed");
    for (let again = 1; again <= 20; again += 1) taivern.endedBadly.set(`pike-1#again-${again}`, "failed");
    const folder = await mkdtemp(join(tmpdir(), "loot-"));
    await expect(new TaivernsAiJobs(() => Promise.resolve(taivern), "my-game").run(REQUEST, folder, () => {})).rejects.toThrow(Error);
    expect(taivern.posted).toHaveLength(21);
  });

  it("connects again after a connection that failed", async () => {
    let tries = 0;
    const jobs = new TaivernsAiJobs(() => ((tries += 1) === 1 ? Promise.reject(new Error("no server")) : Promise.resolve(new FakeTaivern())), "my-game");
    const folder = await mkdtemp(join(tmpdir(), "loot-"));
    await expect(jobs.run(REQUEST, folder, () => {})).rejects.toThrow("no server");
    expect(await jobs.run(REQUEST, folder, () => {})).toHaveLength(2);
  });

  it("goes on when following the job's events fails: its result still comes", async () => {
    const broken: TaivernsLike = {
      postTodos: () => Promise.resolve({ id: "job-1", job: { state: "queued" }, results: () => Promise.resolve([{ output: null, seed: null, files: [], error: null }]) }),
      events: () => ({ [Symbol.asyncIterator]: () => ({ next: () => Promise.reject(new Error("socket closed")) }) }),
      download: () => Promise.resolve(),
    };
    const folder = await mkdtemp(join(tmpdir(), "loot-"));
    expect(await new TaivernsAiJobs(() => Promise.resolve(broken), "my-game").run(REQUEST, folder, () => {})).toEqual([{ files: [], output: null, seed: null }]);
  });
});

describe("AI jobs run by a command", () => {
  /** A command that makes a file for the first todo and fails the second, as the browser tests' stand-in does. */
  const fakeCommand: RunCommand = async (command, args, _env, say) => {
    const [requestFile = "", folder = ""] = args.slice(-2);
    const request = JSON.parse(await readFile(requestFile, "utf8")) as AiRequest;
    say(`${command} ${args[0]} ${request.kind}`);
    await writeFile(join(folder, "made.png"), PNG);
    await writeFile(join(folder, RESULT_FILE), JSON.stringify([{ files: ["made.png"], output: null, seed: 7 }, { failed: "no" }]));
  };

  it("hands the command the request and the folder, and reads each todo's result", async () => {
    const folder = await mkdtemp(join(tmpdir(), "loot-"));
    const said: string[] = [];
    const results = await new CommandAiJobs(["node", "fake.ts"], fakeCommand).run(REQUEST, folder, (line) => said.push(line));
    expect(said).toEqual(["node fake.ts image.generate"]);
    expect(results).toEqual([{ files: [join(folder, "made.png")], output: null, seed: 7 }, { failed: "no" }]);
    expect(await readdir(folder)).toEqual(["made.png"]);
  });

  it("fails as the command fails, leaving the request behind it gone", async () => {
    const folder = await mkdtemp(join(tmpdir(), "loot-"));
    await expect(new CommandAiJobs(["broken"], () => Promise.reject(new Error("crashed"))).run(REQUEST, folder, () => {})).rejects.toThrow("crashed");
    expect(await readdir(folder)).toEqual([]);
  });
});

describe("which AI jobs the editor runs", () => {
  const run: RunCommand = () => Promise.resolve();

  it("is a command when one is named, else the tAIvern named, else none, which says what to set", async () => {
    const connected: string[] = [];
    const connect = (url: string) => {
      connected.push(url);
      return Promise.resolve(new FakeTaivern());
    };
    expect(chosenAiJobs({ ADMIN_AI_COMMAND: "node fake.ts", TAIVERNS_URL: "https://k@t.example/pools/p" }, "game", run, connect)).toBeInstanceOf(CommandAiJobs);
    const taivern = chosenAiJobs({ TAIVERNS_URL: "https://k@t.example/pools/p" }, "game", run, connect);
    expect(taivern).toBeInstanceOf(TaivernsAiJobs);
    expect(connected).toEqual([]);
    await taivern.run(REQUEST, await mkdtemp(join(tmpdir(), "loot-")), () => {});
    expect(connected).toEqual(["https://k@t.example/pools/p"]);
    await expect(chosenAiJobs({}, "game", run, connect).run(REQUEST, "/nowhere", () => {})).rejects.toThrow("TAIVERNS_URL");
  });

  it("connects with the tAIverns client itself", async () => {
    const client = await taivernsClient("https://key@taiverns.example/pools/pool-1");
    expect(typeof client.postTodos).toBe("function");
  });
});
