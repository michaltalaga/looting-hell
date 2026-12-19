import { mkdir, readdir, rename, rm, writeFile } from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import { extname, join } from "node:path";
import type { Plugin } from "vite";
import { CELL_TASK, GRIDS_API } from "../grids.ts";
import { isSafeId } from "../ids.ts";
import { isJsonObject } from "../json.ts";
import type { Json, JsonObject } from "../json.ts";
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

/**
 * Answers one request under the grids API:
 * - `GET /<grid>`: what each cell was made from, by row, then column;
 * - `POST /<grid>/<row>/<column>`: starts making the cell from the body's `from` as a job, answering with its id;
 * - `GET /<grid>/<row>/<column>/preview`: the cell's preview picture;
 * - `GET /<grid>/<row>/<column>/model`: its 3D model, where its cells are models;
 * - `GET /<grid>/<row>/<column>/steps`: the names of the pictures of its steps, in order;
 * - `GET /<grid>/<row>/<column>/steps/<name>`: one of them;
 * - `GET /<grid>/<file>`: a model the grid's cells share, such as their clips.
 */
export class GridsApi {
  private readonly makers: readonly CellMaker[];
  private readonly stepsRoot: string;
  private readonly board: JobBoard;

  constructor(makers: readonly CellMaker[], stepsRoot: string, board: JobBoard) {
    this.makers = makers;
    this.stepsRoot = stepsRoot;
    this.board = board;
  }

  async answer(method: string, path: string, body: string, reply: Reply): Promise<void> {
    const [gridId = "", row, column, what, name, ...rest] = path.split("?")[0]?.split("/").filter(Boolean) ?? [];
    const maker = this.makers.find((candidate) => candidate.grid === gridId);
    if (maker && method === "GET" && row !== undefined && column === undefined && isSharedFile(row)) return sendFile(join(maker.folder, row), MODEL_TYPES, reply);
    const ids = [row, column].filter((id) => id !== undefined);
    if (!maker || rest.length > 0 || !ids.every(isSafeId)) return reply.json(404, { error: `Nothing is made at ${path}` });
    if (row === undefined) return method === "GET" ? reply.json(200, await gridMadeFrom(maker)) : notAllowed(method, path, reply);
    if (column === undefined) return reply.json(404, { error: `Name the cell's column in ${path}` });
    const cell = { row, column };
    if (what === undefined) return method === "POST" ? this.make(maker, cell, body, reply) : notAllowed(method, path, reply);
    if (method !== "GET") return notAllowed(method, path, reply);
    if (what === "preview" && name === undefined) return sendFile(join(cellFolder(maker, cell), maker.preview), PICTURE_TYPES, reply);
    if (what === "model" && name === undefined && maker.model) return sendFile(join(cellFolder(maker, cell), maker.model), MODEL_TYPES, reply);
    if (what === "steps" && name === undefined) return reply.json(200, await stepNames(this.stepsOf(maker, cell)));
    if (what === "steps" && name !== undefined && (await stepNames(this.stepsOf(maker, cell))).includes(name)) return sendFile(join(this.stepsOf(maker, cell), name), PICTURE_TYPES, reply);
    reply.json(404, { error: `Nothing is made at ${path}` });
  }

  private make(maker: CellMaker, cell: Cell, body: string, reply: Reply): void {
    const request = parsedJson(body);
    if (!isJsonObject(request) || !("from" in request)) return reply.json(400, { error: "The body must be JSON with what to make the cell from, as `from`" });
    const order: CellOrder = { ...cell, from: request["from"] ?? null };
    const job = this.board.start({ collection: maker.grid, recordId: `${cell.row}/${cell.column}`, task: CELL_TASK }, (say) => makeNow(maker, order, { steps: this.stepsOf(maker, cell), shared: maker.folder }, say));
    reply.json(202, { job: job.id });
  }

  private stepsOf(maker: CellMaker, cell: Cell): string {
    return join(this.stepsRoot, maker.grid, cell.row, cell.column);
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

/** Makes a cell into a fresh folder, then swaps it for the old one, so a failed make leaves the old cell as it was. */
async function makeNow(maker: CellMaker, order: CellOrder, { steps, shared }: Omit<CellPlaces, "folder">, say: (line: string) => void): Promise<void> {
  const final = cellFolder(maker, order);
  const making = `${final}.making`;
  await rm(making, { recursive: true, force: true });
  await rm(steps, { recursive: true, force: true });
  await mkdir(making, { recursive: true });
  await mkdir(steps, { recursive: true });
  await mkdir(shared, { recursive: true });
  try {
    await maker.make(order, { folder: making, steps, shared }, say);
    await rm(final, { recursive: true, force: true });
    await rename(making, final);
    await remember(maker, order);
  } finally {
    await rm(making, { recursive: true, force: true });
  }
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
export function gridsApi(makers: readonly CellMaker[], stepsRoot: string, board: JobBoard): Plugin {
  const api = new GridsApi(makers, stepsRoot, board);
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
