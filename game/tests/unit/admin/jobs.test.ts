import { describe, expect, it } from "vitest";
import { SerialBlender } from "../../../admin/blender/serialBlender.ts";
import type { Blender } from "../../../admin/blender/blender.ts";
import type { Json } from "../../../admin/editor/json.ts";
import type { Reply } from "../../../admin/editor/server/reply.ts";
import { JobBoard, answerJobs } from "../../../admin/editor/server/jobBoard.ts";

const about = (recordId: string, task = "made") => ({ collection: "statues", recordId, task });

/** Work that says a line, then waits until let go, and fails when told to. */
function heldWork() {
  let letGo: (failure?: string) => void = () => undefined;
  const work = (say: (line: string) => void) => {
    say("started");
    return new Promise<void>((resolve, reject) => (letGo = (failure) => (failure ? reject(new Error(failure)) : resolve())));
  };
  return { work, letGo: (failure?: string) => letGo(failure) };
}

describe("the job board", () => {
  it("runs work in the background, newest job first, and tells how each ended", async () => {
    const board = new JobBoard();
    const first = heldWork();
    const second = heldWork();
    const a = board.start(about("a"), first.work);
    const b = board.start(about("b"), second.work);
    await Promise.resolve();
    expect(board.list().map((job) => [job.recordId, job.state])).toEqual([["b", "running"], ["a", "running"]]);
    first.letGo();
    second.letGo("cracked");
    await Promise.all([board.ended(a.id), board.ended(b.id)]);
    expect(board.get(a.id)).toMatchObject({ state: "done", said: 1, lines: ["started"], error: null });
    expect(board.get(b.id)).toMatchObject({ state: "failed", error: "cracked" });
  });

  it("gives the running job back when the same work is asked for again, and starts a new one after it ended", async () => {
    const board = new JobBoard();
    const held = heldWork();
    const first = board.start(about("a"), held.work);
    expect(board.start(about("a"), held.work).id).toBe(first.id);
    expect(board.start(about("a", "drafts"), () => Promise.resolve()).id).not.toBe(first.id);
    held.letGo();
    await board.ended(first.id);
    expect(board.start(about("a"), () => Promise.resolve()).id).not.toBe(first.id);
  });

  it("keeps only the last lines a job said, and counts them all", async () => {
    const board = new JobBoard();
    const job = board.start(about("a"), (say) => {
      for (let line = 1; line <= 50; line += 1) say(String(line));
      return Promise.resolve();
    });
    await board.ended(job.id);
    const ended = board.get(job.id)!;
    expect(ended.said).toBe(50);
    expect(ended.lines.at(-1)).toBe("50");
    expect(ended.lines.length).toBeLessThan(50);
  });

  it("forgets the oldest ended jobs, never one still running", async () => {
    const board = new JobBoard();
    const held = heldWork();
    const running = board.start(about("long"), held.work);
    for (let index = 0; index < 100; index += 1) await board.ended(board.start(about(String(index)), () => Promise.resolve()).id);
    expect(board.get(running.id)?.state).toBe("running");
    expect(board.list().length).toBeLessThan(100);
    expect(board.list().some((job) => job.recordId === "99")).toBe(true);
    expect(board.list().some((job) => job.recordId === "0")).toBe(false);
  });

  it("answers the page: every job, one job, or why not", async () => {
    const board = new JobBoard();
    const job = board.start(about("a"), () => Promise.resolve());
    await board.ended(job.id);
    const answer = (method: string, path: string) => {
      const seen: { status?: number; body?: Json } = {};
      const reply: Reply = { json: (status, body) => Object.assign(seen, { status, body }), file: () => undefined };
      answerJobs(board, method, path, reply);
      return seen;
    };
    expect(answer("GET", "/").body).toHaveLength(1);
    expect(answer("GET", `/${job.id}`).body).toMatchObject({ state: "done" });
    expect(answer("GET", "/nope").status).toBe(404);
    expect(answer("GET", `/${job.id}/more`).status).toBe(404);
    expect(answer("POST", "/").status).toBe(405);
  });
});

describe("Blender, one script at a time", () => {
  it("runs a script only after the one before it ended, however that ended, telling a waiting one why it waits", async () => {
    const calls: string[] = [];
    const inner: Blender = {
      async run(script) {
        calls.push(`start ${script}`);
        await new Promise((resolve) => setTimeout(resolve, 5));
        calls.push(`end ${script}`);
        if (script === "bad") throw new Error("crashed");
      },
    };
    const blender = new SerialBlender(inner);
    const said: string[] = [];
    const runs = [blender.run("bad", [], () => undefined), blender.run("good", [], (line) => said.push(line))];
    await expect(runs[0]).rejects.toThrow();
    await runs[1];
    expect(calls).toEqual(["start bad", "end bad", "start good", "end good"]);
    expect(said).toHaveLength(1);
  });
});
