import { mkdtemp, readFile, readdir, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import type { IncomingMessage, Server, ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { JOBS_API, MADE_API } from "../../../admin/editor/api.ts";
import { HttpJobs } from "../../../admin/editor/infrastructure/httpJobs.ts";
import { HttpMadeFiles } from "../../../admin/editor/infrastructure/httpMadeFiles.ts";
import { MAKE_TASK } from "../../../admin/editor/jobs.ts";
import type { JobSummary } from "../../../admin/editor/jobs.ts";
import type { Json } from "../../../admin/editor/json.ts";
import { madeState } from "../../../admin/editor/madeFiles.ts";
import { JobBoard, jobsApi } from "../../../admin/editor/server/jobBoard.ts";
import { MADE_FROM_FILE, MadeFilesApi, madeFilesApi } from "../../../admin/editor/server/madeFilesApi.ts";
import type { Maker } from "../../../admin/editor/server/madeFilesApi.ts";
import type { Reply } from "../../../admin/editor/server/reply.ts";

/** A maker that writes what it was asked for into the file, or fails when asked to. */
function fakeMaker(folder: string, calls: string[] = []): Maker {
  return {
    collection: "statues",
    folder,
    extension: ".txt",
    async make(from, out, say) {
      calls.push(`start ${JSON.stringify(from)}`);
      say("carving");
      await new Promise((resolve) => setTimeout(resolve, 5));
      if (from === "crack") throw new Error("the stone cracked");
      await writeFile(out, JSON.stringify(from));
      calls.push(`end ${JSON.stringify(from)}`);
    },
  };
}

interface Recorded {
  status?: number;
  body?: Json;
  file?: string;
}

function recordingReply(): { reply: Reply; seen: Recorded } {
  const seen: Recorded = {};
  return {
    seen,
    reply: {
      json: (status, body) => Object.assign(seen, { status, body }),
      file: (path) => (seen.file = path),
    },
  };
}

async function asked(api: MadeFilesApi, method: string, path: string, body = ""): Promise<Recorded> {
  const { reply, seen } = recordingReply();
  await api.answer(method, path, body, reply);
  return seen;
}

/** Starts a make and waits for its job to end: how it ended, and what it said. */
async function made(api: MadeFilesApi, board: JobBoard, path: string, from: Json): Promise<JobSummary> {
  const started = await asked(api, "POST", path, JSON.stringify({ from }));
  expect(started.status).toBe(202);
  const id = (started.body as { job: string }).job;
  await board.ended(id);
  return board.get(id)!;
}

const folder = () => mkdtemp(join(tmpdir(), "made-"));

describe("made files on the local server", () => {
  it("makes a file as a job, which says what the tool says, and remembers what it was made from", async () => {
    const dir = await folder();
    const board = new JobBoard();
    const api = new MadeFilesApi([fakeMaker(dir)], board);
    expect((await asked(api, "GET", "/statues")).body).toEqual({});
    const job = await made(api, board, "/statues/david", { pose: "standing" });
    expect(job).toMatchObject({ collection: "statues", recordId: "david", task: MAKE_TASK, state: "done", lines: ["carving"] });
    expect(JSON.parse(await readFile(join(dir, "david.txt"), "utf8"))).toEqual({ pose: "standing" });
    expect((await asked(api, "GET", "/statues")).body).toEqual({ david: { pose: "standing" } });
    expect((await asked(api, "GET", "/statues/david")).file).toBe(join(dir, "david.txt"));
  });

  it("keeps the old file when the tool fails, and leaves nothing half made", async () => {
    const dir = await folder();
    const board = new JobBoard();
    const api = new MadeFilesApi([fakeMaker(dir)], board);
    await made(api, board, "/statues/david", "marble");
    expect((await made(api, board, "/statues/david", "crack")).state).toBe("failed");
    expect(JSON.parse(await readFile(join(dir, "david.txt"), "utf8"))).toBe("marble");
    expect((await asked(api, "GET", "/statues")).body).toEqual({ david: "marble" });
    expect((await readdir(dir)).sort()).toEqual(["david.txt", MADE_FROM_FILE]);
  });

  it("makes files side by side, remembering each of those that end together", async () => {
    const dir = await folder();
    const board = new JobBoard();
    const api = new MadeFilesApi([fakeMaker(dir)], board);
    await Promise.all(["a", "b", "c"].map((id, index) => made(api, board, `/statues/${id}`, index)));
    expect((await asked(api, "GET", "/statues")).body).toEqual({ a: 0, b: 1, c: 2 });
  });

  it("refuses what it can't do", async () => {
    const api = new MadeFilesApi([fakeMaker(await folder())], new JobBoard());
    expect((await asked(api, "GET", "/paintings")).status).toBe(404);
    expect((await asked(api, "GET", "/statues/a/b")).status).toBe(404);
    expect((await asked(api, "POST", "/statues/..", JSON.stringify({ from: 1 }))).status).toBe(404);
    expect((await asked(api, "GET", "/statues/never")).status).toBe(404);
    expect((await asked(api, "POST", "/statues/a", "not json")).status).toBe(400);
    expect((await asked(api, "POST", "/statues/a", JSON.stringify({ to: 1 }))).status).toBe(400);
    expect((await asked(api, "DELETE", "/statues/a")).status).toBe(405);
  });

  it("reads a broken record of what files were made from as none", async () => {
    const dir = await folder();
    await writeFile(join(dir, MADE_FROM_FILE), "[1, 2]");
    expect((await asked(new MadeFilesApi([fakeMaker(dir)], new JobBoard()), "GET", "/statues")).body).toEqual({});
  });
});

describe("made files over HTTP", () => {
  let server: Server | null = null;

  afterEach(() => {
    server?.close();
    server = null;
  });

  /** The plugins' handlers behind a real HTTP server, and the page's client for them. */
  async function served(dir: string): Promise<HttpMadeFiles> {
    const board = new JobBoard();
    const handlers = new Map<string, (request: IncomingMessage, response: ServerResponse) => void>();
    for (const plugin of [madeFilesApi([fakeMaker(dir)], board), jobsApi(board)]) {
      (plugin.configureServer as (server: unknown) => void)({ middlewares: { use: (prefix: string, mounted: (request: IncomingMessage, response: ServerResponse) => void) => handlers.set(prefix, mounted) } });
    }
    // Vite mounts each handler under its API's path and strips it from the address.
    server = createServer((request, response) => {
      const prefix = [MADE_API, JOBS_API].find((candidate) => request.url?.startsWith(candidate)) ?? "";
      request.url = request.url?.slice(prefix.length) || "/";
      handlers.get(prefix)?.(request, response);
    });
    await new Promise<void>((resolve) => server?.listen(0, "127.0.0.1", resolve));
    const { port } = server.address() as AddressInfo;
    const base = `http://127.0.0.1:${port}`;
    const jobs = new HttpJobs(`${base}${JOBS_API}`, (url, init) => fetch(url, init));
    return new HttpMadeFiles(`${base}${MADE_API}`, (url, init) => fetch(url, init), jobs, () => new Promise((resolve) => setTimeout(resolve, 1)));
  }

  it("follows the job, telling the tool's lines, then serves the file", async () => {
    const dir = await folder();
    const made = await served(dir);
    const lines: string[] = [];
    expect(await made.make("statues", "david", { pose: "standing" }, (line) => lines.push(line))).toEqual({ made: true });
    expect(lines).toEqual(["carving"]);
    expect(await made.madeFrom("statues")).toEqual(new Map([["david", { pose: "standing" }]]));
    const file = await fetch(made.fileUrl("statues", "david"));
    expect(JSON.parse(await file.text())).toEqual({ pose: "standing" });
  });

  it("tells the page how a make failed, and when the server refused", async () => {
    const made = await served(await folder());
    expect(await made.make("statues", "david", "crack", () => undefined)).toHaveProperty("failed");
    expect(await made.make("paintings", "x", 1, () => undefined)).toHaveProperty("failed");
    await expect(made.madeFrom("paintings")).rejects.toThrow();
  });

  it("refuses a body too big to be a request", async () => {
    const made = await served(await folder());
    const response = await fetch(made.fileUrl("statues", "a"), { method: "POST", body: "x".repeat(2_000_000) });
    expect(response.status).toBe(413);
  });
});

describe("following a job", () => {
  /** A server that tells a job's story one answer at a time: lines it said, kept only the last few, then its end. */
  function story(...answers: Partial<JobSummary>[]): HttpJobs {
    let asked = 0;
    return new HttpJobs("/jobs", () => {
      const answer = answers[Math.min(asked++, answers.length - 1)];
      return Promise.resolve(answer ? Response.json({ id: "1", collection: "c", recordId: "r", task: "t", error: null, ...answer }) : new Response(null, { status: 404 }));
    });
  }

  it("tells each line once, even when the server kept only the last few", async () => {
    const jobs = story({ state: "running", said: 1, lines: ["a"] }, { state: "running", said: 4, lines: ["c", "d"] }, { state: "done", said: 5, lines: ["d", "e"] });
    const lines: string[] = [];
    expect(await jobs.follow("1", (line) => lines.push(line), () => Promise.resolve())).toEqual({ done: true });
    expect(lines).toEqual(["a", "c", "d", "e"]);
  });

  it("says why it failed, and when the server forgot it", async () => {
    expect(await story({ state: "failed", said: 0, lines: [], error: "no stone" }).follow("1", () => undefined, () => Promise.resolve())).toEqual({ failed: "no stone" });
    expect(await story().follow("1", () => undefined, () => Promise.resolve())).toHaveProperty("failed");
    await expect(new HttpJobs("/jobs", () => Promise.resolve(new Response(null, { status: 500 }))).list()).rejects.toThrow();
  });
});

describe("a made file's state", () => {
  it("is none before it is made, current while the record gives the same, outdated after", () => {
    expect(madeState({ a: 1 }, undefined)).toBe("none");
    expect(madeState({ a: 1 }, { a: 1 })).toBe("current");
    expect(madeState({ a: 2 }, { a: 1 })).toBe("outdated");
  });
});
