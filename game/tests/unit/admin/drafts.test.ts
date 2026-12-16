import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { HttpDrafts } from "../../../admin/editor/infrastructure/httpDrafts.ts";
import { HttpJobs } from "../../../admin/editor/infrastructure/httpJobs.ts";
import type { JobSummary } from "../../../admin/editor/jobs.ts";
import type { Json } from "../../../admin/editor/json.ts";
import { DraftsApi, draftsApi } from "../../../admin/editor/server/draftsApi.ts";
import type { Drafter } from "../../../admin/editor/server/draftsApi.ts";
import { JobBoard } from "../../../admin/editor/server/jobBoard.ts";
import type { Reply } from "../../../admin/editor/server/reply.ts";
import { SOURCES_NOTES } from "../../../admin/editor/server/sourcesApi.ts";

/** A drafter that writes a picture for each colour it is asked for, noting the colour; none for an empty list. */
const painter: Drafter = {
  collection: "statues",
  async make(from, folder, say) {
    say("painting");
    const colours = Array.isArray(from) ? from.map(String) : [];
    return Promise.all(colours.map(async (colour) => {
      const file = join(folder, `${colour}.png`);
      await writeFile(file, colour);
      return { file, notes: { colour } };
    }));
  },
};

interface Seen {
  status?: number;
  body?: Json;
  file?: string;
  type?: string;
}

async function setUp() {
  const drafts = await mkdtemp(join(tmpdir(), "drafts-"));
  const sources = await mkdtemp(join(tmpdir(), "sources-"));
  const board = new JobBoard();
  let clock = Date.UTC(2026, 11, 16, 9, 0, 0);
  const api = new DraftsApi({ drafts, sources, accept: [".png"] }, [painter], board, () => new Date(clock += 1000));
  const asked = async (method: string, path: string, body: Json = null): Promise<Seen> => {
    const seen: Seen = {};
    const reply: Reply = { json: (status, json) => Object.assign(seen, { status, body: json }), file: (file, type) => Object.assign(seen, { file, type }) };
    await api.answer(method, path, body === null ? "" : JSON.stringify(body), reply);
    return seen;
  };
  /** Asks for drafts and waits for their job to end: how it ended. */
  const drafted = async (from: Json): Promise<JobSummary | undefined> => {
    const started = await asked("POST", "/statues/venus", { from });
    const id = (started.body as { job: string }).job;
    await board.ended(id);
    return board.get(id);
  };
  return { sources, asked, drafted };
}

describe("drafts on the local server", () => {
  it("makes drafts as a job and lists them, the newest batch first", async () => {
    const { asked, drafted } = await setUp();
    expect((await asked("GET", "/statues/venus")).body).toEqual({ drafts: [] });
    expect((await drafted(["red", "blue"]))?.state).toBe("done");
    expect((await drafted(["gold"]))?.lines).toEqual(["painting", "Made 1 draft."]);
    const listed = ((await asked("GET", "/statues/venus")).body as { drafts: string[] }).drafts;
    expect(listed.map((draft) => draft.split("/")[1])).toEqual(["gold.png", "red.png", "blue.png"]);
    const sent = await asked("GET", `/statues/venus/${listed[0]}`);
    expect(await readFile(sent.file!, "utf8")).toBe("gold");
    expect(sent.type).toBe("image/png");
  });

  it("fails a job that made no drafts, and lists none of it", async () => {
    const { asked, drafted } = await setUp();
    const job = await drafted([]);
    expect(job?.state).toBe("failed");
    expect((await asked("GET", "/statues/venus")).body).toEqual({ drafts: [] });
  });

  it("keeps a draft as one of the record's source files, with its notes beside it", async () => {
    const { sources, asked, drafted } = await setUp();
    await drafted(["red"]);
    const [draft] = ((await asked("GET", "/statues/venus")).body as { drafts: string[] }).drafts;
    const kept = await asked("POST", "/statues/venus/keep", { draft: draft! });
    expect(kept.status).toBe(201);
    const file = (kept.body as { file: string }).file;
    expect(file).toMatch(/^statues\/venus\/venus-red-[0-9a-f]{8}\.png$/);
    expect(await readFile(join(sources, file), "utf8")).toBe("red");
    const notes = JSON.parse(await readFile(join(sources, "statues", "venus", SOURCES_NOTES), "utf8")) as Record<string, Json>;
    expect(notes[file.split("/")[2]!]).toEqual({ colour: "red" });
  });

  it("refuses what isn't a record's draft, or a request it doesn't take", async () => {
    const { asked, drafted } = await setUp();
    await drafted(["red"]);
    expect((await asked("GET", "/statues/venus/none/red.png")).status).toBe(404);
    expect((await asked("GET", "/statues/venus/../x.png")).status).toBe(404);
    expect((await asked("POST", "/statues/venus/keep", { draft: "none/red.png" })).status).toBe(404);
    expect((await asked("POST", "/statues/venus/keep", { draft: "a/b/c" })).status).toBe(404);
    expect((await asked("POST", "/statues/venus/keep", null)).status).toBe(404);
    expect((await asked("GET", "/vases/amphora")).status).toBe(404);
    expect((await asked("GET", "/statues/Venus")).status).toBe(404);
    expect((await asked("POST", "/statues/venus", "red")).status).toBe(400);
    expect((await asked("DELETE", "/statues/venus")).status).toBe(405);
  });

  it("is served by a plugin under its own path", () => {
    let mounted = "";
    (draftsApi({ drafts: "/d", sources: "/s", accept: [] }, [painter], new JobBoard()).configureServer as (server: unknown) => void)({ middlewares: { use: (prefix: string) => (mounted = prefix) } });
    expect(mounted).toBe("/api/drafts");
  });
});

describe("drafts from the page", () => {
  const job = (state: JobSummary["state"], lines: string[]): JobSummary => ({ id: "7", collection: "statues", recordId: "venus", task: "drafts", state, said: lines.length, lines, error: state === "failed" ? "no paint" : null });

  function server(answers: Record<string, Response | (() => Response)>) {
    const asked: string[] = [];
    const fetch = (url: string, init?: RequestInit) => {
      asked.push(`${init?.method ?? "GET"} ${url}`);
      const answer = answers[`${init?.method ?? "GET"} ${url}`];
      return Promise.resolve(typeof answer === "function" ? answer() : (answer ?? Response.json({ error: "no" }, { status: 404 })));
    };
    return { asked, drafts: new HttpDrafts("/api/drafts", fetch, new HttpJobs("/api/jobs", fetch), () => Promise.resolve()) };
  }

  it("lists a record's drafts, and where each is read", async () => {
    const { drafts } = server({ "GET /api/drafts/statues/venus": Response.json({ drafts: ["b1/red.png", 3] }) });
    expect(await drafts.list("statues", "venus")).toEqual(["b1/red.png"]);
    expect(drafts.url("statues", "venus", "b1/red.png")).toBe("/api/drafts/statues/venus/b1/red.png");
    await expect(server({}).drafts.list("statues", "venus")).rejects.toThrow();
  });

  it("asks for drafts and follows their job until it ends, telling its lines", async () => {
    const said: string[] = [];
    let polls = 0;
    const { drafts } = server({
      "POST /api/drafts/statues/venus": Response.json({ job: "7" }, { status: 202 }),
      "GET /api/jobs/7": () => Response.json((polls += 1) === 1 ? job("running", ["painting"]) : job("done", ["painting", "done"])),
    });
    expect(await drafts.make("statues", "venus", { prompt: "red" }, (line) => said.push(line))).toEqual({ made: true });
    expect(said).toEqual(["painting", "done"]);
    const failing = server({ "POST /api/drafts/statues/venus": Response.json({ job: "7" }, { status: 202 }), "GET /api/jobs/7": () => Response.json(job("failed", [])) });
    expect(await failing.drafts.make("statues", "venus", null, () => {})).toEqual({ failed: "no paint" });
    expect(await server({}).drafts.make("statues", "venus", null, () => {})).toHaveProperty("failed");
  });

  it("keeps a draft and gives its path, or the server's reason", async () => {
    const { drafts, asked } = server({ "POST /api/drafts/statues/venus/keep": Response.json({ file: "statues/venus/v-1.png" }, { status: 201 }) });
    expect(await drafts.keep("statues", "venus", "b1/red.png")).toBe("statues/venus/v-1.png");
    expect(asked).toEqual(["POST /api/drafts/statues/venus/keep"]);
    await expect(server({ "POST /api/drafts/statues/venus/keep": Response.json({ error: "too big" }, { status: 400 }) }).drafts.keep("statues", "venus", "x")).rejects.toThrow("too big");
    await expect(server({ "POST /api/drafts/statues/venus/keep": new Response("oops", { status: 500 }) }).drafts.keep("statues", "venus", "x")).rejects.toThrow("500");
  });
});
