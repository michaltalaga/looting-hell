import type { IncomingMessage, ServerResponse } from "node:http";
import type { Plugin } from "vite";
import { CONTENT_API } from "../api.ts";
import { isJsonObject, idOf } from "../json.ts";
import type { Json } from "../json.ts";
import { readRecords, writeRecord } from "./contentFiles.ts";
import type { CollectionFiles } from "./contentFiles.ts";

/** A record bigger than this is a mistake, not content. */
const MAX_BODY_BYTES = 1_000_000;

export interface ApiResponse {
  readonly status: number;
  readonly body: Json;
}

/**
 * Answers one request under the content API: `GET /<collection>` lists its records,
 * `PUT /<collection>/<id>` writes one. The path is relative to the API's own.
 */
export async function answerContentRequest(collections: readonly CollectionFiles[], method: string, path: string, body: string): Promise<ApiResponse> {
  const [collectionId = "", recordId, ...rest] = path.split("?")[0]?.split("/").filter(Boolean) ?? [];
  const files = collections.find((collection) => collection.id === collectionId);
  if (!files || rest.length > 0) return { status: 404, body: { error: `No content at ${path}` } };
  try {
    if (method === "GET" && recordId === undefined) return { status: 200, body: await readRecords(files) };
    if (method === "PUT" && recordId !== undefined) return await put(files, recordId, body);
    return { status: 405, body: { error: `${method} isn't allowed at ${path}` } };
  } catch (error) {
    return { status: 500, body: { error: error instanceof Error ? error.message : String(error) } };
  }
}

async function put(files: CollectionFiles, recordId: string, body: string): Promise<ApiResponse> {
  let record: Json;
  try {
    record = JSON.parse(body) as Json;
  } catch {
    return { status: 400, body: { error: "The body isn't JSON" } };
  }
  if (!isJsonObject(record) || idOf(record) !== recordId) return { status: 400, body: { error: `The body must be a record whose id is "${recordId}"` } };
  await writeRecord(files, record);
  return { status: 200, body: { saved: recordId } };
}

/** A Vite plugin that serves the content API on the local dev server, the only place the editor runs. */
export function contentApi(collections: readonly CollectionFiles[]): Plugin {
  return {
    name: "content-api",
    configureServer(server) {
      server.middlewares.use(CONTENT_API, (request, response) => {
        void respond(collections, request, response);
      });
    },
  };
}

async function respond(collections: readonly CollectionFiles[], request: IncomingMessage, response: ServerResponse): Promise<void> {
  const body = await readBody(request);
  const answer = body === null ? { status: 413, body: { error: "The body is too big" } } : await answerContentRequest(collections, request.method ?? "GET", request.url ?? "/", body);
  response.statusCode = answer.status;
  response.setHeader("Content-Type", "application/json");
  response.end(JSON.stringify(answer.body));
}

/** The request's body, or null when it is too big. */
async function readBody(request: IncomingMessage): Promise<string | null> {
  let size = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk));
    size += buffer.length;
    if (size > MAX_BODY_BYTES) return null;
    chunks.push(buffer);
  }
  return Buffer.concat(chunks).toString("utf8");
}
