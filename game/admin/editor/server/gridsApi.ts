import { cp, mkdir, readdir, rename, rm, writeFile } from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import { extname, join } from "node:path";
import type { Plugin } from "vite";
import { CELL_TASK, GRIDS_API, NO_STEER, steerOf, steered } from "../grids.ts";
import { isSafeId } from "../ids.ts";
import { isJsonObject } from "../json.ts";
import type { Json, JsonObject } from "../json.ts";
import { CellVersions } from "./cellVersions.ts";
import type { JobBoard } from "./jobBoard.ts";
import { readJsonObject } from "./jsonFile.ts";
import { MADE_FROM_FILE } from "./madeFilesApi.ts";
import { httpReply } from "./reply.ts";
import type { Reply } from "./reply.ts";
import { parsedJson, readBody } from "./requestBody.ts";

/** One cell to make: its row, its column, and what the page says it is made from. */
export interface CellOrder {
  readonly row: string;
  readonly column: string;
  readonly from: Json;
}

/**
 * Where a maker puts a cell's files (a fresh folder, swapped in when it is done), pictures of its steps (in
 * the user's cache, never committed), and files its cells share, such as the clips of every fighter on one body.
 */
export interface CellPlaces {
  readonly folder: string;
  readonly steps: string;
  readonly shared: string;
}

/** A shared file as a cell's file names it, from the cell's own folder (`<folder>/<row>/<column>/`). */
export const sharedFromCell = (name: string) => `../../${name}`;

/**
 * Makes one grid's cells with tools, such as a fighter from a warband's concept art. A cell's files go in
 * `<folder>/<row>/<column>/`, and each row's folder remembers in `made.json` what each of its cells was
 * made from.
 */
export interface CellMaker {
  readonly grid: string;
  readonly folder: string;
  /** The file in a cell's folder that the grid shows, such as `preview.png`. */
  readonly preview: string;
  /** The 3D model in a cell's folder (a GLB), such as `fighter.glb`, where the grid's cells are models. */
  readonly model?: string;
  /** Makes the cell's files in `places.folder`, leaving pictures of its steps in `places.steps`, named so they sort in order. */
  make(order: CellOrder, places: CellPlaces, say: (line: string) => void): Promise<void>;
}

const PICTURE_TYPES: Readonly<Record<string, string>> = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp" };
const MODEL_TYPES: Readonly<Record<string, string>> = { ".glb": "model/gltf-binary" };

/** The most tries one request may ask for. */
const MAX_TRIES = 8;

/**
 * Answers one request under the grids API:
 * - `GET /<grid>`: what each cell was made from, by row, then column;
 * - `POST /<grid>/<row>/<column>`: starts making the cell from the body's `from` as a job, answering with
 *   its id; the cell made is kept as a version and put in use;
 * - `POST /<grid>/<row>/<column>/tries`: starts making `count` more tries from the body's `from`, each
 *   varied, kept as versions but not put in use;
 * - `GET /<grid>/<row>/<column>/preview`: the cell's preview picture;
 * - `GET /<grid>/<row>/<column>/model`: its 3D model, where its cells are models;
 * - `GET /<grid>/<row>/<column>/steps`: the names of the pictures of its steps, in order;
 * - `GET /<grid>/<row>/<column>/steps/<name>`: one of them;
 * - `GET /<grid>/<row>/<column>/versions`: its versions kept on this machine, newest first;
 * - `GET /<grid>/<row>/<column>/versions/<id>/preview`: a version's preview picture;
 * - `POST /<grid>/<row>/<column>/versions/<id>/use`: puts a version in use;
 * - `GET /<grid>/<file>`: a model the grid's cells share, such as their clips.
 *
 * Versions and step pictures are kept in the user's cache, never committed.
 */
export class GridsApi {
  private readonly makers: readonly CellMaker[];
  private readonly stepsRoot: string;
  private readonly versionsRoot: string;
  private readonly board: JobBoard;

  constructor(makers: readonly CellMaker[], roots: { readonly steps: string; readonly versions: string }, board: JobBoard) {
    this.makers = makers;
    this.stepsRoot = roots.steps;
    this.versionsRoot = roots.versions;
    this.board = board;
  }

  async answer(method: string, path: string, body: string, reply: Reply): Promise<void> {
    const [gridId = "", row, column, what, name, last, ...rest] = path.split("?")[0]?.split("/").filter(Boolean) ?? [];
    const maker = this.makers.find((candidate) => candidate.grid === gridId);
    if (maker && method === "GET" && row !== undefined && column === undefined && isSharedFile(row)) return sendFile(join(maker.folder, row), MODEL_TYPES, reply);
    const ids = [row, column].filter((id) => id !== undefined);
    if (!maker || rest.length > 0 || (last !== undefined && what !== "versions") || !ids.every(isSafeId)) return reply.json(404, { error: `Nothing is made at ${path}` });
    if (row === undefined) return method === "GET" ? reply.json(200, await gridMadeFrom(maker)) : notAllowed(method, path, reply);
    if (column === undefined) return reply.json(404, { error: `Name the cell's column in ${path}` });
    const cell = { row, column };
    if (what === undefined) return method === "POST" ? this.make(maker, cell, body, reply) : notAllowed(method, path, reply);
    if (what === "tries" && name === undefined) return method === "POST" ? this.tryMore(maker, cell, body, reply) : notAllowed(method, path, reply);
    if (what === "versions" && name !== undefined) return this.version(maker, cell, method, name, last, reply);
    if (method !== "GET") return notAllowed(method, path, reply);
    if (what === "preview" && name === undefined) return sendFile(join(cellFolder(maker, cell), maker.preview), PICTURE_TYPES, reply);
    if (what === "model" && name === undefined && maker.model) return sendFile(join(cellFolder(maker, cell), maker.model), MODEL_TYPES, reply);
    if (what === "steps" && name === undefined) return reply.json(200, await stepNames(this.stepsOf(maker, cell)));
    if (what === "steps" && name !== undefined && (await stepNames(this.stepsOf(maker, cell))).includes(name)) return sendFile(join(this.stepsOf(maker, cell), name), PICTURE_TYPES, reply);
    if (what === "versions" && name === undefined) return reply.json(200, (await this.versionsOf(maker, cell).list(await cellMadeFrom(maker, cell))).map(({ id, note, inUse }) => ({ id, note, inUse })));
    reply.json(404, { error: `Nothing is made at ${path}` });
  }

  private make(maker: CellMaker, cell: Cell, body: string, reply: Reply): void {
    const request = parsedJson(body);
    if (!isJsonObject(request) || !("from" in request)) return reply.json(400, { error: "The body must be JSON with what to make the cell from, as `from`" });
    const from = request["from"] ?? null;
    this.startJob(maker, cell, reply, async (say) => {
      try {
        const version = await this.makeVersion(maker, cell, () => from, say);
        await this.use(maker, cell, version);
      } catch (error) {
        await this.showStepsOfFailed(maker, cell);
        throw error;
      }
    });
  }

  private tryMore(maker: CellMaker, cell: Cell, body: string, reply: Reply): void {
    const request = parsedJson(body);
    const count = isJsonObject(request) ? request["count"] : undefined;
    if (!isJsonObject(request) || !("from" in request) || typeof count !== "number" || !Number.isInteger(count) || count < 1 || count > MAX_TRIES) {
      return reply.json(400, { error: `The body must be JSON with what to make the tries from, as \`from\`, and how many, 1 to ${MAX_TRIES}, as \`count\`` });
    }
    const from = request["from"] ?? null;
    const note = steerOf(from).note;
    this.startJob(maker, cell, reply, async (say) => {
      for (let tried = 1; tried <= count; tried++) {
        say(`Try ${tried} of ${count}`);
        // Each try is varied by its version's number, which no other version of the cell has.
        await this.makeVersion(maker, cell, (id) => steered(from, { ...NO_STEER, note, variation: id }), say);
      }
    });
  }

  private startJob(maker: CellMaker, cell: Cell, reply: Reply, work: (say: (line: string) => void) => Promise<void>): void {
    const job = this.board.start({ collection: maker.grid, recordId: `${cell.row}/${cell.column}`, task: CELL_TASK }, work);
    reply.json(202, { job: job.id });
  }

  /** Makes a version of the cell into a folder of its own, having kept the cell as it was first, if it has no versions yet. */
  private async makeVersion(maker: CellMaker, cell: Cell, from: (id: number) => Json, say: (line: string) => void): Promise<string> {
    const versions = this.versionsOf(maker, cell);
    await versions.keepFirst({ folder: cellFolder(maker, cell), steps: this.stepsOf(maker, cell), from: await cellMadeFrom(maker, cell) });
    await mkdir(maker.folder, { recursive: true });
    const made = await versions.make(from, (places, madeFrom) => maker.make({ ...cell, from: madeFrom }, { folder: places.files, steps: places.steps, shared: maker.folder }, say));
    return made.id;
  }

  /** Puts a version in use: its files become the cell's (swapped in whole), its step pictures the cell's, and what it was made from remembered. */
  private async use(maker: CellMaker, cell: Cell, id: string): Promise<boolean> {
    const versions = this.versionsOf(maker, cell);
    const files = await versions.filesOf(id);
    if (!files) return false;
    const final = cellFolder(maker, cell);
    const making = `${final}.making`;
    await rm(making, { recursive: true, force: true });
    try {
      await cp(files, making, { recursive: true });
      await rm(final, { recursive: true, force: true });
      await rename(making, final);
    } finally {
      await rm(making, { recursive: true, force: true });
    }
    const steps = this.stepsOf(maker, cell);
    await rm(steps, { recursive: true, force: true });
    await cp(versions.stepsOf(id), steps, { recursive: true });
    await remember(maker, { ...cell, from: await versions.fromOf(id) });
    await versions.markInUse(id);
    return true;
  }

  /** A version's preview, or putting it in use. */
  private async version(maker: CellMaker, cell: Cell, method: string, id: string, what: string | undefined, reply: Reply): Promise<void> {
    const files = await this.versionsOf(maker, cell).filesOf(id);
    if (!files || (what !== "preview" && what !== "use")) return reply.json(404, { error: "No such version" });
    if (what === "preview") return method === "GET" ? sendFile(join(files, maker.preview), PICTURE_TYPES, reply) : notAllowed(method, `versions/${id}/preview`, reply);
    if (method !== "POST") return notAllowed(method, `versions/${id}/use`, reply);
    await this.use(maker, cell, id);
    reply.json(200, { used: id });
  }

  /** Shows the pictures of the steps a failed make got to, in place of the cell's own, to see which step failed. */
  private async showStepsOfFailed(maker: CellMaker, cell: Cell): Promise<void> {
    const failed = await this.versionsOf(maker, cell).lastFailedSteps();
    if (!failed) return;
    const steps = this.stepsOf(maker, cell);
    await rm(steps, { recursive: true, force: true });
    await cp(failed, steps, { recursive: true });
  }

  private stepsOf(maker: CellMaker, cell: Cell): string {
    return join(this.stepsRoot, maker.grid, cell.row, cell.column);
  }

  private versionsOf(maker: CellMaker, cell: Cell): CellVersions {
    return new CellVersions(join(this.versionsRoot, maker.grid, cell.row, cell.column));
  }
}

interface Cell {
  readonly row: string;
  readonly column: string;
}

function notAllowed(method: string, path: string, reply: Reply): void {
  reply.json(405, { error: `${method} isn't allowed at ${path}` });
}

/** A shared file's name: a model's, with nothing that leads out of the grid's folder. */
function isSharedFile(name: string): boolean {
  return /^[a-z0-9][a-z0-9.-]*$/.test(name) && !name.includes("..") && extname(name).toLowerCase() in MODEL_TYPES;
}

/** A row folder's record of what its cells were made from, written by one job at a time, since jobs may end together. */
const writing = new Map<string, Promise<void>>();

async function remember(maker: CellMaker, order: CellOrder): Promise<void> {
  const file = join(maker.folder, order.row, MADE_FROM_FILE);
  const written = (writing.get(file) ?? Promise.resolve()).then(async () => writeSorted(file, { ...(await readJsonObject(file)), [order.column]: order.from }));
  writing.set(file, written.catch(() => undefined));
  await written;
}

/** Sorted by key, two spaces and a final newline, as the formatter keeps JSON. */
async function writeSorted(file: string, records: JsonObject): Promise<void> {
  const sorted = Object.fromEntries(Object.entries(records).sort(([a], [b]) => a.localeCompare(b)));
  await writeFile(file, `${JSON.stringify(sorted, null, 2)}\n`);
}

function cellFolder(maker: CellMaker, cell: Cell): string {
  return join(maker.folder, cell.row, cell.column);
}

async function cellMadeFrom(maker: CellMaker, cell: Cell): Promise<Json | undefined> {
  return (await readJsonObject(join(maker.folder, cell.row, MADE_FROM_FILE)))[cell.column];
}

async function gridMadeFrom(maker: CellMaker): Promise<JsonObject> {
  const rows = (await entries(maker.folder)).filter((entry) => entry.isDirectory() && isSafeId(entry.name));
  const made = await Promise.all(rows.map(async (row) => [row.name, await readJsonObject(join(maker.folder, row.name, MADE_FROM_FILE))] as const));
  return Object.fromEntries(made.filter(([, cells]) => Object.keys(cells).length > 0));
}

async function stepNames(folder: string): Promise<string[]> {
  return (await entries(folder))
    .filter((entry) => entry.isFile() && extname(entry.name).toLowerCase() in PICTURE_TYPES)
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}

async function entries(folder: string) {
  try {
    return await readdir(folder, { withFileTypes: true });
  } catch {
    return [];
  }
}

/** Sends a made file of one of these types, if it is there. */
async function sendFile(path: string, types: Readonly<Record<string, string>>, reply: Reply): Promise<void> {
  const type = types[extname(path).toLowerCase()];
  const there = type !== undefined && (await entries(join(path, ".."))).some((entry) => entry.isFile() && join(path, "..", entry.name) === path);
  if (!there) return reply.json(404, { error: "No such file has been made" });
  reply.file(path, type);
}

/** A Vite plugin that serves the grids API on the local dev server, its cells made as jobs on the board. */
export function gridsApi(makers: readonly CellMaker[], roots: { readonly steps: string; readonly versions: string }, board: JobBoard): Plugin {
  const api = new GridsApi(makers, roots, board);
  return {
    name: "grids-api",
    configureServer(server) {
      server.middlewares.use(GRIDS_API, (request, response) => {
        void respond(api, request, response);
      });
    },
  };
}

async function respond(api: GridsApi, request: IncomingMessage, response: ServerResponse): Promise<void> {
  const body = await readBody(request);
  if (body === null) return httpReply(response).json(413, { error: "The body is too big" });
  await api.answer(request.method ?? "GET", request.url ?? "/", body, httpReply(response));
}
