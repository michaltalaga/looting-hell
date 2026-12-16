import { createReadStream } from "node:fs";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import { join } from "node:path";
import type { Plugin } from "vite";
import { MADE_API } from "../api.ts";
import { isSafeId } from "../ids.ts";
import { isJsonObject } from "../json.ts";
import type { Json, JsonObject } from "../json.ts";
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

/** How the server answers: plain JSON, a file, or a stream of JSON lines that ends when the work does. */
export interface Reply {
  json(status: number, body: Json): void;
  file(path: string): void;
  lines(): { send(line: Json): void; end(): void };
}

/**
 * Answers one request under the made-files API: `GET /<collection>` says what each file was made from,
 * `GET /<collection>/<id>` sends the file, `POST /<collection>/<id>` makes it from the body's `from`,
 * streaming the tool's lines as `{ "say": … }` and ending with `{ "made": true }` or `{ "failed": … }`.
 * Files are made one at a time, since a tool may load the whole machine.
 */
export class MadeFilesApi {
  private readonly makers: readonly Maker[];
  private queue: Promise<void> = Promise.resolve();
  /** Files asked for and not yet made. */
  private pending = 0;

  constructor(makers: readonly Maker[]) {
    this.makers = makers;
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

  private async make(maker: Maker, recordId: string, body: string, reply: Reply): Promise<void> {
    const request = parsed(body);
    if (!isJsonObject(request) || !("from" in request)) return reply.json(400, { error: "The body must be JSON with what to make the file from, as `from`" });
    const from = request["from"] ?? null;
    const stream = reply.lines();
    if (this.pending > 0) stream.send({ say: "Waiting for the file being made before this one…" });
    this.pending += 1;
    const done = this.queue.then(() => this.makeNow(maker, recordId, from, (line) => stream.send({ say: line }))).finally(() => (this.pending -= 1));
    this.queue = done.then(
      () => undefined,
      () => undefined,
    );
    try {
      await done;
      stream.send({ made: true });
    } catch (error) {
      stream.send({ failed: error instanceof Error ? error.message : String(error) });
    }
    stream.end();
  }

  private async makeNow(maker: Maker, recordId: string, from: Json, say: (line: string) => void): Promise<void> {
    const making = join(maker.folder, `${recordId}.making${maker.extension}`);
    try {
      await mkdir(maker.folder, { recursive: true });
      await maker.make(from, making, say);
      await rename(making, fileOf(maker, recordId));
      await writeMadeFrom(maker, { ...(await madeFrom(maker)), [recordId]: from });
    } finally {
      await rm(making, { force: true });
    }
  }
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

/** A Vite plugin that serves the made-files API on the local dev server. */
export function madeFilesApi(makers: readonly Maker[]): Plugin {
  const api = new MadeFilesApi(makers);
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

/** Answers over HTTP: JSON lines are sent as they come, so the page shows a tool's progress live. */
export function httpReply(response: ServerResponse): Reply {
  return {
    json(status, body) {
      response.statusCode = status;
      response.setHeader("Content-Type", "application/json");
      response.end(JSON.stringify(body));
    },
    file(path) {
      response.statusCode = 200;
      response.setHeader("Content-Type", "application/octet-stream");
      response.setHeader("Cache-Control", "no-store");
      createReadStream(path).pipe(response);
    },
    lines() {
      response.statusCode = 200;
      response.setHeader("Content-Type", "application/x-ndjson");
      response.setHeader("Cache-Control", "no-store");
      return {
        send: (line) => response.write(`${JSON.stringify(line)}\n`),
        end: () => response.end(),
      };
    },
  };
}
