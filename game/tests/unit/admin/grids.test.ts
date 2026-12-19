import { mkdtemp, readFile, readdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CELL_TASK, cellState } from "../../../admin/editor/grids.ts";
import { HttpGrids } from "../../../admin/editor/infrastructure/httpGrids.ts";
import { HttpJobs } from "../../../admin/editor/infrastructure/httpJobs.ts";
import type { JobSummary } from "../../../admin/editor/jobs.ts";
import type { Json } from "../../../admin/editor/json.ts";
import { GridsApi } from "../../../admin/editor/server/gridsApi.ts";
import type { CellMaker } from "../../../admin/editor/server/gridsApi.ts";
import { JobBoard } from "../../../admin/editor/server/jobBoard.ts";
import { MADE_FROM_FILE } from "../../../admin/editor/server/madeFilesApi.ts";
import type { Reply } from "../../../admin/editor/server/reply.ts";

/** A maker of statues for a sculptors' grid: writes what it was asked for, with pictures of its steps, or fails when asked to. */
function fakeMaker(folder: string): CellMaker {
  return {
    grid: "statues",
    folder,
    preview: "preview.png",
    model: "statue.glb",
    async make(order, places, say) {
      say(`carving ${order.column} for ${order.row}`);
      await writeFile(join(places.steps, "10-polish.png"), "polish");
      await writeFile(join(places.steps, "2-rough.png"), "rough");
      await writeFile(join(places.steps, "notes.txt"), "not a picture");
      await new Promise((resolve) => setTimeout(resolve, 5));
      if (order.from === "crack") throw new Error("the stone cracked");
      await writeFile(join(places.folder, "statue.txt"), JSON.stringify(order.from));
      await writeFile(join(places.folder, "preview.png"), "picture");
      if (order.from !== "relief") await writeFile(join(places.folder, "statue.glb"), "model");
      await writeFile(join(places.shared, "plinth.glb"), "shared model");
    },
  };
}

interface Recorded {
  status?: number;
  body?: Json;
  file?: string;
  type?: string;
}

async function asked(api: GridsApi, method: string, path: string, body = ""): Promise<Recorded> {
  const seen: Recorded = {};
  const reply: Reply = {
    json: (status, json) => Object.assign(seen, { status, body: json }),
    file: (file, type) => Object.assign(seen, { file, type }),
  };
  await api.answer(method, path, body, reply);
  return seen;
}

async function made(api: GridsApi, board: JobBoard, path: string, from: Json): Promise<JobSummary> {
  const started = await asked(api, "POST", path, JSON.stringify({ from }));
  expect(started.status).toBe(202);
  const id = (started.body as { job: string }).job;
  await board.ended(id);
  return board.get(id)!;
}

const folder = (name: string) => mkdtemp(join(tmpdir(), `${name}-`));

async function setUp() {
  const cells = await folder("cells");
  const steps = await folder("steps");
  const board = new JobBoard();
  return { cells, steps, board, api: new GridsApi([fakeMaker(cells)], steps, board) };
}

describe("a grid's cells on the local server", () => {
  it("makes a cell as a job into its row's folder, and remembers what it was made from, by row and column", async () => {
    const { cells, board, api } = await setUp();
    expect((await asked(api, "GET", "/statues")).body).toEqual({});
    const job = await made(api, board, "/statues/florence/david", { pose: "standing" });
    expect(job).toMatchObject({ collection: "statues", recordId: "florence/david", task: CELL_TASK, state: "done", lines: ["carving david for florence"] });
    expect(JSON.parse(await readFile(join(cells, "florence", "david", "statue.txt"), "utf8"))).toEqual({ pose: "standing" });
    await made(api, board, "/statues/florence/pieta", 1);
    await made(api, board, "/statues/rome/moses", 2);
    expect((await asked(api, "GET", "/statues")).body).toEqual({ florence: { david: { pose: "standing" }, pieta: 1 }, rome: { moses: 2 } });
    expect(JSON.parse(await readFile(join(cells, "florence", MADE_FROM_FILE), "utf8"))).toEqual({ david: { pose: "standing" }, pieta: 1 });
  });

  it("serves a cell's preview and the pictures of its steps, in order", async () => {
    const { cells, steps, board, api } = await setUp();
    await made(api, board, "/statues/florence/david", 1);
    expect(await asked(api, "GET", "/statues/florence/david/preview")).toMatchObject({ file: join(cells, "florence", "david", "preview.png"), type: "image/png" });
    expect((await asked(api, "GET", "/statues/florence/david/steps")).body).toEqual(["2-rough.png", "10-polish.png"]);
    expect((await asked(api, "GET", "/statues/florence/david/steps/2-rough.png")).file).toBe(join(steps, "statues", "florence", "david", "2-rough.png"));
    expect((await asked(api, "GET", "/statues/florence/david/steps/notes.txt")).status).toBe(404);
    expect((await asked(api, "GET", "/statues/rome/moses/preview")).status).toBe(404);
    expect((await asked(api, "GET", "/statues/rome/moses/steps")).body).toEqual([]);
  });

  it("serves a cell's 3D model, where its grid's cells are models and it was made", async () => {
    const { cells, board, api } = await setUp();
    await made(api, board, "/statues/florence/david", 1);
    await made(api, board, "/statues/florence/door", "relief");
    expect(await asked(api, "GET", "/statues/florence/david/model")).toMatchObject({ file: join(cells, "florence", "david", "statue.glb"), type: "model/gltf-binary" });
    expect((await asked(api, "GET", "/statues/florence/door/model")).status).toBe(404);
    const pictures = new GridsApi([{ ...fakeMaker(cells), model: undefined }], cells, board);
    expect((await asked(pictures, "GET", "/statues/florence/david/model")).status).toBe(404);
  });

  it("serves the models its cells share, from the grid's own folder, and nothing outside it", async () => {
    const { cells, board, api } = await setUp();
    expect((await asked(api, "GET", "/statues/plinth.glb")).status).toBe(404);
    await made(api, board, "/statues/florence/david", 1);
    expect(await asked(api, "GET", "/statues/plinth.glb")).toMatchObject({ file: join(cells, "plinth.glb"), type: "model/gltf-binary" });
    expect((await asked(api, "GET", "/statues/..glb")).status).toBe(404);
    expect((await asked(api, "GET", "/statues/florence")).status).toBe(404);
    expect((await asked(api, "POST", "/statues/plinth.glb")).status).toBe(404);
  });

  it("keeps the old cell when the tool fails, and leaves nothing half made, but shows the steps it got to", async () => {
    const { cells, board, api } = await setUp();
    await made(api, board, "/statues/florence/david", "marble");
    expect((await made(api, board, "/statues/florence/david", "crack")).state).toBe("failed");
    expect(JSON.parse(await readFile(join(cells, "florence", "david", "statue.txt"), "utf8"))).toBe("marble");
    expect((await asked(api, "GET", "/statues")).body).toEqual({ florence: { david: "marble" } });
    expect((await readdir(join(cells, "florence"))).sort()).toEqual(["david", MADE_FROM_FILE]);
    expect((await asked(api, "GET", "/statues/florence/david/steps")).body).toEqual(["2-rough.png", "10-polish.png"]);
  });

  it("makes cells of one row side by side, remembering each of those that end together", async () => {
    const { board, api } = await setUp();
    await Promise.all(["a", "b", "c"].map((column, index) => made(api, board, `/statues/florence/${column}`, index)));
    expect((await asked(api, "GET", "/statues")).body).toEqual({ florence: { a: 0, b: 1, c: 2 } });
  });

  it("refuses what it can't do", async () => {
    const { api } = await setUp();
    expect((await asked(api, "GET", "/paintings")).status).toBe(404);
    expect((await asked(api, "GET", "/statues/florence")).status).toBe(404);
    expect((await asked(api, "POST", "/statues/../david", JSON.stringify({ from: 1 }))).status).toBe(404);
    expect((await asked(api, "POST", "/statues/florence/David", JSON.stringify({ from: 1 }))).status).toBe(404);
    expect((await asked(api, "GET", "/statues/florence/david/steps/a/b")).status).toBe(404);
    expect((await asked(api, "GET", "/statues/florence/david/other")).status).toBe(404);
    expect((await asked(api, "POST", "/statues/florence/david", "not json")).status).toBe(400);
    expect((await asked(api, "POST", "/statues/florence/david", JSON.stringify({ to: 1 }))).status).toBe(400);
    expect((await asked(api, "DELETE", "/statues/florence/david")).status).toBe(405);
    expect((await asked(api, "POST", "/statues")).status).toBe(405);
    expect((await asked(api, "POST", "/statues/florence/david/preview")).status).toBe(405);
  });
});

describe("a cell's state", () => {
  it("is missing until made, ready while made from what it gives, out of date once that changes, and not makeable when it can't be", () => {
    expect(cellState({ from: { a: 1 } }, undefined)).toBe("missing");
    expect(cellState({ from: { a: 1 } }, { a: 1 })).toBe("ready");
    expect(cellState({ from: { a: 2 } }, { a: 1 })).toBe("outdated");
    expect(cellState({ cannot: "no concept art" }, { a: 1 })).toBe("cannot");
  });
});

/** The grids API and the jobs API answered in memory, as the page's fetch sees them. */
function serverFetch(api: GridsApi, board: JobBoard) {
  return async (url: string, init?: RequestInit): Promise<Response> => {
    if (url.startsWith("/jobs/")) {
      const job = board.get(url.slice("/jobs/".length));
      return job ? Response.json(job) : Response.json({}, { status: 404 });
    }
    const seen = await asked(api, init?.method ?? "GET", url.slice("/grids".length), typeof init?.body === "string" ? init.body : "");
    if (seen.file !== undefined) return new Response(await readFile(seen.file), { headers: { "Content-Type": seen.type ?? "" } });
    return Response.json(seen.body ?? null, { status: seen.status ?? 200 });
  };
}

describe("a grid's cells from the page", () => {
  it("makes a cell, following its job to the end, then reads what it was made from and where its pictures are", async () => {
    const { api, board } = await setUp();
    const fetch = serverFetch(api, board);
    const grids = new HttpGrids("/grids", fetch, new HttpJobs("/jobs", fetch), () => new Promise((resolve) => setTimeout(resolve, 1)));
    const lines: string[] = [];
    const jobs: string[] = [];
    expect(await grids.make("statues", "florence", "david", { pose: "standing" }, (line) => lines.push(line), (job) => jobs.push(job))).toEqual({ made: true });
    expect(lines).toEqual(["carving david for florence"]);
    expect(jobs).toHaveLength(1);
    expect(await grids.madeFrom("statues")).toEqual({ florence: { david: { pose: "standing" } } });
    expect(await (await fetch(grids.previewUrl("statues", "florence", "david"))).text()).toBe("picture");
    expect(await (await fetch(grids.modelUrl("statues", "florence", "david"))).text()).toBe("model");
    const steps = await grids.stepUrls("statues", "florence", "david");
    expect(await Promise.all(steps.map(async (url) => (await fetch(url)).text()))).toEqual(["rough", "polish"]);
  });

  it("says why a cell failed, and refuses to read a grid the server doesn't know", async () => {
    const { api, board } = await setUp();
    const fetch = serverFetch(api, board);
    const grids = new HttpGrids("/grids", fetch, new HttpJobs("/jobs", fetch), () => new Promise((resolve) => setTimeout(resolve, 1)));
    expect(await grids.make("statues", "florence", "david", "crack", () => undefined)).toHaveProperty("failed");
    expect(await grids.make("paintings", "florence", "david", 1, () => undefined)).toHaveProperty("failed");
    await expect(grids.madeFrom("paintings")).rejects.toThrow();
    expect(await grids.stepUrls("paintings", "florence", "david")).toEqual([]);
  });
});
