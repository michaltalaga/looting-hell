import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import { join } from "node:path";
import type { Plugin } from "vite";
import { MADE_API } from "../api.ts";
import { isSafeId } from "../ids.ts";
import { MAKE_TASK } from "../jobs.ts";
import { isJsonObject } from "../json.ts";
import type { Json, JsonObject } from "../json.ts";
import type { JobBoard } from "./jobBoard.ts";
import { httpReply } from "./reply.ts";
import type { Reply } from "./reply.ts";
import { readBody } from "./requestBody.ts";

/** Makes one collection's files with a tool, such as Blender making 3D models. */
export interface Maker {
  readonly collection: string;
  /** The folder the files go in, each named by its record's id. */
  readonly folder: string;
  /** The files' extension, such as `.glb`. */
  readonly extension: string;
  /** Makes the file at `out` from what the page sent, telling what it does line by line. */
  make(from: Json, out: string, say: (line: string) => void): Promise<void>;
}

/** Where a folder remembers what each of its files was made from. */
export const MADE_FROM_FILE = "made.json";

/**
 * Answers one request under the made-files API: `GET /<collection>` says what each file was made from,
 * `GET /<collection>/<id>` sends the file, `POST /<collection>/<id>` starts making it from the body's
 * `from` as a job on the board, and answers with the job's id. Jobs run side by side: a tool that can
 * run only once at a time, such as Blender, waits its turn itself.
 */
export class MadeFilesApi {
  private readonly makers: readonly Maker[];
  private readonly board: JobBoard;

  constructor(makers: readonly Maker[], board: JobBoard) {
    this.makers = makers;
    this.board = board;
  }

  async answer(method: string, path: string, body: string, reply: Reply): Promise<void> {
    const [collectionId = "", recordId, ...rest] = path.split("?")[0]?.split("/").filter(Boolean) ?? [];
    const maker = this.makers.find((candidate) => candidate.collection === collectionId);
    if (!maker || rest.length > 0 || (recordId !== undefined && !isSafeId(recordId))) return reply.json(404, { error: `Nothing is made at ${path}` });
    if (method === "GET" && recordId === undefined) return reply.json(200, await madeFrom(maker));
    if (method === "GET" && recordId !== undefined) return this.sendFile(maker, recordId, reply);
    if (method === "POST" && recordId !== undefined) return this.make(maker, recordId, body, reply);
    reply.json(405, { error: `${method} isn't allowed at ${path}` });
  }

  private async sendFile(maker: Maker, recordId: string, reply: Reply): Promise<void> {
    const path = fileOf(maker, recordId);
    if (!(recordId in (await madeFrom(maker)))) return reply.json(404, { error: `No file has been made for ${recordId}` });
    reply.file(path);
  }

  private make(maker: Maker, recordId: string, body: string, reply: Reply): void {
    const request = parsed(body);
    if (!isJsonObject(request) || !("from" in request)) return reply.json(400, { error: "The body must be JSON with what to make the file from, as `from`" });
    const from = request["from"] ?? null;
    const job = this.board.start({ collection: maker.collection, recordId, task: MAKE_TASK }, (say) => makeNow(maker, recordId, from, say));
    reply.json(202, { job: job.id });
  }
}

async function makeNow(maker: Maker, recordId: string, from: Json, say: (line: string) => void): Promise<void> {
  const making = join(maker.folder, `${recordId}.making${maker.extension}`);
  try {
    await mkdir(maker.folder, { recursive: true });
    await maker.make(from, making, say);
    await rename(making, fileOf(maker, recordId));
    await remember(maker, recordId, from);
  } finally {
    await rm(making, { force: true });
  }
}

/** A folder's record of what its files were made from, written by one job at a time, since jobs may end together. */
const writing = new Map<string, Promise<void>>();

async function remember(maker: Maker, recordId: string, from: Json): Promise<void> {
  const written = (writing.get(maker.folder) ?? Promise.resolve()).then(async () => writeMadeFrom(maker, { ...(await madeFrom(maker)), [recordId]: from }));
  writing.set(maker.folder, written.catch(() => undefined));
  await written;
}

function fileOf(maker: Maker, recordId: string): string {
  return join(maker.folder, `${recordId}${maker.extension}`);
}

function parsed(body: string): Json | undefined {
  try {
    return JSON.parse(body) as Json;
  } catch {
    return undefined;
  }
}

async function madeFrom(maker: Maker): Promise<JsonObject> {
  try {
    const value = JSON.parse(await readFile(join(maker.folder, MADE_FROM_FILE), "utf8")) as Json;
    return isJsonObject(value) ? value : {};
  } catch {
    return {};
  }
}

/** Sorted by id, two spaces and a final newline, as the formatter keeps JSON. */
async function writeMadeFrom(maker: Maker, records: JsonObject): Promise<void> {
  const sorted = Object.fromEntries(Object.entries(records).sort(([a], [b]) => a.localeCompare(b)));
  await writeFile(join(maker.folder, MADE_FROM_FILE), `${JSON.stringify(sorted, null, 2)}\n`);
}

/** A Vite plugin that serves the made-files API on the local dev server, its work done as jobs on the board. */
export function madeFilesApi(makers: readonly Maker[], board: JobBoard): Plugin {
  const api = new MadeFilesApi(makers, board);
  return {
    name: "made-files-api",
    configureServer(server) {
      server.middlewares.use(MADE_API, (request, response) => {
        void respond(api, request, response);
      });
    },
  };
}

async function respond(api: MadeFilesApi, request: IncomingMessage, response: ServerResponse): Promise<void> {
  const body = await readBody(request);
  if (body === null) return httpReply(response).json(413, { error: "The body is too big" });
  await api.answer(request.method ?? "GET", request.url ?? "/", body, httpReply(response));
}
