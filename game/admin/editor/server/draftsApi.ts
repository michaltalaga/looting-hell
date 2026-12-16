import { createReadStream } from "node:fs";
import { mkdir, readdir, writeFile } from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import { basename, join } from "node:path";
import type { Plugin } from "vite";
import { DRAFTS_API } from "../api.ts";
import { DRAFTS_TASK } from "../drafts.ts";
import { isSafeId } from "../ids.ts";
import { isJsonObject } from "../json.ts";
import type { Json } from "../json.ts";
import type { JobBoard } from "./jobBoard.ts";
import { readJsonObject } from "./jsonFile.ts";
import { httpReply } from "./reply.ts";
import type { Reply } from "./reply.ts";
import { parsedJson, readBody } from "./requestBody.ts";
import { FileRefused, contentTypeOf, keepFile, noteSource } from "./sourcesApi.ts";

/** A draft the tool made: its file, and what to note of where it came from once it is kept. */
export interface MadeDraft {
  readonly file: string;
  readonly notes: Json;
}

/** Makes one collection's drafts with a tool, such as pictures from a prompt by an AI model. */
export interface Drafter {
  readonly collection: string;
  /** Makes drafts from what the page sent into the folder, telling what it does line by line. */
  make(from: Json, folder: string, say: (line: string) => void): Promise<readonly MadeDraft[]>;
}

/** Where the local server keeps the drafts, and where a kept one goes. */
export interface DraftFolders {
  /** The drafts, which are never committed: in the user's own cache. */
  readonly drafts: string;
  /** The record's source files, where a kept draft is copied. */
  readonly sources: string;
  /** The kinds of file the sources folder takes. */
  readonly accept: readonly string[];
}

/** In each batch of drafts' folder, what to note of each draft once kept, by its file's name. */
const BATCH_NOTES = "drafts.json";
/** A batch of drafts is named by when it was asked for: the names sort in that order. */
const batchName = (at: Date) => at.toISOString().replace(/\D/g, "").slice(0, 17);
/** A draft's id: its batch and its file. */
const draftId = (batch: string, file: string) => `${batch}/${file}`;
const isSafeFile = (name: string) => /^[a-z0-9][a-z0-9.-]*$/.test(name);

/**
 * Answers one request under the drafts API: `GET /<collection>/<record>` lists the record's drafts,
 * newest first; `POST` there starts a job that makes more from the body's `from`; `GET
 * /<collection>/<record>/<batch>/<file>` sends one; and `POST /<collection>/<record>/keep` keeps the
 * body's `draft` as one of the record's source files, with its notes, and answers with its path.
 */
export class DraftsApi {
  private readonly folders: DraftFolders;
  private readonly drafters: readonly Drafter[];
  private readonly board: JobBoard;
  private readonly now: () => Date;

  constructor(folders: DraftFolders, drafters: readonly Drafter[], board: JobBoard, now = () => new Date()) {
    this.folders = folders;
    this.drafters = drafters;
    this.board = board;
    this.now = now;
  }

  async answer(method: string, path: string, body: string, reply: Reply): Promise<void> {
    const [collectionId = "", recordId = "", ...rest] = path.split("?")[0]?.split("/").filter(Boolean) ?? [];
    const drafter = this.drafters.find((candidate) => candidate.collection === collectionId);
    if (!drafter || !isSafeId(recordId)) return reply.json(404, { error: `No drafts are made at ${path}` });
    const where = { collectionId, recordId };
    if (method === "GET" && rest.length === 0) return reply.json(200, { drafts: await this.list(where) });
    if (method === "GET" && rest.length === 2) return this.send(where, rest.join("/"), reply);
    if (method === "POST" && rest.length === 0) return this.make(drafter, recordId, body, reply);
    if (method === "POST" && rest.length === 1 && rest[0] === "keep") return this.keep(where, body, reply);
    reply.json(405, { error: `${method} isn't allowed at ${path}` });
  }

  private folderOf({ collectionId, recordId }: RecordAt): string {
    return join(this.folders.drafts, collectionId, recordId);
  }

  private async list(where: RecordAt): Promise<string[]> {
    const batches = (await namesIn(this.folderOf(where))).filter(isSafeFile).sort().reverse();
    const drafts: string[] = [];
    for (const batch of batches) drafts.push(...Object.keys(await readJsonObject(join(this.folderOf(where), batch, BATCH_NOTES))).map((file) => draftId(batch, file)));
    return drafts;
  }

  /** A draft's file, when its id names one of the record's drafts. */
  private async draftFile(where: RecordAt, draft: string): Promise<{ readonly file: string; readonly notes: Json } | null> {
    const [batch = "", file = "", ...rest] = draft.split("/");
    if (rest.length > 0 || !isSafeFile(batch) || !isSafeFile(file)) return null;
    const notes = await readJsonObject(join(this.folderOf(where), batch, BATCH_NOTES));
    return file in notes ? { file: join(this.folderOf(where), batch, file), notes: notes[file] ?? null } : null;
  }

  private async send(where: RecordAt, draft: string, reply: Reply): Promise<void> {
    const found = await this.draftFile(where, draft);
    if (!found) return reply.json(404, { error: `No draft ${draft}` });
    reply.file(found.file, contentTypeOf(found.file));
  }

  private make(drafter: Drafter, recordId: string, body: string, reply: Reply): void {
    const request = parsedJson(body);
    if (!isJsonObject(request) || !("from" in request)) return reply.json(400, { error: "The body must be JSON with what to make the drafts from, as `from`" });
    const from = request["from"] ?? null;
    const folder = join(this.folderOf({ collectionId: drafter.collection, recordId }), batchName(this.now()));
    const job = this.board.start({ collection: drafter.collection, recordId, task: DRAFTS_TASK }, (say) => makeBatch(drafter, from, folder, say));
    reply.json(202, { job: job.id });
  }

  private async keep(where: RecordAt, body: string, reply: Reply): Promise<void> {
    const request = parsedJson(body);
    const draft = isJsonObject(request) && typeof request["draft"] === "string" ? request["draft"] : "";
    const found = await this.draftFile(where, draft);
    if (!found) return reply.json(404, { error: `No draft ${draft}` });
    try {
      const kept = await keepFile(this.folders.sources, where.collectionId, where.recordId, `${where.recordId}-${basename(found.file)}`, createReadStream(found.file), this.folders.accept);
      await noteSource(this.folders.sources, kept, found.notes);
      reply.json(201, { file: kept });
    } catch (error) {
      if (!(error instanceof FileRefused)) throw error;
      reply.json(400, { error: error.message });
    }
  }
}

interface RecordAt {
  readonly collectionId: string;
  readonly recordId: string;
}

/** Makes a batch of drafts in its folder, and notes what each is: a batch with none made fails. */
async function makeBatch(drafter: Drafter, from: Json, folder: string, say: (line: string) => void): Promise<void> {
  await mkdir(folder, { recursive: true });
  const made = await drafter.make(from, folder, say);
  if (made.length === 0) throw new Error("No drafts were made");
  const notes = Object.fromEntries(made.map((draft) => [basename(draft.file), draft.notes]));
  await writeFile(join(folder, BATCH_NOTES), `${JSON.stringify(notes, null, 2)}\n`);
  say(made.length === 1 ? "Made 1 draft." : `Made ${made.length} drafts.`);
}

async function namesIn(folder: string): Promise<string[]> {
  try {
    return await readdir(folder);
  } catch {
    return [];
  }
}

/** A Vite plugin that serves the drafts API on the local dev server, its drafts made as jobs on the board. */
export function draftsApi(folders: DraftFolders, drafters: readonly Drafter[], board: JobBoard): Plugin {
  const api = new DraftsApi(folders, drafters, board);
  return {
    name: "drafts-api",
    configureServer(server) {
      server.middlewares.use(DRAFTS_API, (request, response) => {
        void respond(api, request, response);
      });
    },
  };
}

async function respond(api: DraftsApi, request: IncomingMessage, response: ServerResponse): Promise<void> {
  const body = await readBody(request);
  if (body === null) return httpReply(response).json(413, { error: "The body is too big" });
  await api.answer(request.method ?? "GET", request.url ?? "/", body, httpReply(response));
}
