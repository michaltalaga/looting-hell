import { createHash, randomUUID } from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdir, rename, rm, stat } from "node:fs/promises";
import { basename, dirname, extname, join } from "node:path";
import { pipeline } from "node:stream/promises";
import type { Plugin } from "vite";
import { SOURCES_API } from "../api.ts";
import { isSafeId, slug } from "../ids.ts";
import type { Json } from "../json.ts";
import { noteInJson } from "./jsonFile.ts";
import { localApi } from "./localApi.ts";
import { notAllowed } from "./reply.ts";
import type { Reply } from "./reply.ts";

/** The biggest file kept: a big model, not a mistake. */
const MAX_FILE_BYTES = 512 * 1024 * 1024;
/** How long a kept file's name may be before the part of its hash that keeps it apart. */
const NAME_LENGTH = 40;
const HASH_LENGTH = 8;
/** What each kind of file is served as. */
const CONTENT_TYPES: Readonly<Record<string, string>> = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".glb": "model/gltf-binary" };

/** Beside the kept files of a record, what each came from, by file name, where that was noted: a picture's model and prompt, say. */
export const SOURCES_NOTES = "sources.json";

/** What a kept file is served as, by its extension. */
export function contentTypeOf(path: string): string | undefined {
  return CONTENT_TYPES[extname(path).toLowerCase()];
}

/** A file refused, and why, as the page is told. */
export class FileRefused extends Error {}

/**
 * Keeps a file for a record in the sources folder, in `<collection>/<record>/`, named after the name
 * given and the start of its hash, so a changed file never takes an old one's name. Gives its path
 * in the sources folder.
 */
export async function keepFile(root: string, collectionId: string, recordId: string, name: string, bytes: AsyncIterable<Uint8Array | string>, accept: readonly string[]): Promise<string> {
  const extension = extname(name).toLowerCase();
  if (!isSafeId(collectionId) || !isSafeId(recordId)) throw new FileRefused("No such record");
  if (!accept.includes(extension)) throw new FileRefused(`Only ${accept.join(", ")} files are taken`);
  const folder = join(root, collectionId, recordId);
  await mkdir(folder, { recursive: true });
  const adding = join(folder, `.adding-${randomUUID()}`);
  try {
    const hash = createHash("sha256");
    const measured = async function*(chunks: AsyncIterable<Uint8Array | string>) {
      let size = 0;
      for await (const chunk of chunks) {
        size += chunk.length;
        if (size > MAX_FILE_BYTES) throw new FileRefused("The file is too big");
        hash.update(chunk);
        yield chunk;
      }
    };
    await pipeline(bytes, measured, createWriteStream(adding));
    const kept = `${slug(name.slice(0, -extension.length || undefined)).slice(0, NAME_LENGTH) || "file"}-${hash.digest("hex").slice(0, HASH_LENGTH)}${extension}`;
    await rename(adding, join(folder, kept));
    return `${collectionId}/${recordId}/${kept}`;
  } finally {
    await rm(adding, { force: true });
  }
}

/** Notes where a kept file came from, in its folder's `sources.json`, beside what is noted of the others. */
export async function noteSource(root: string, path: string, notes: Json): Promise<void> {
  const file = sourceFile(root, path);
  if (!file) throw new FileRefused(`No file ${path}`);
  await noteInJson(join(dirname(file), SOURCES_NOTES), basename(file), notes);
}

/** The file a path in the sources folder names, or null when the path could lead out of it. */
export function sourceFile(root: string, path: string): string | null {
  const parts = path.split("/");
  const [collectionId = "", recordId = "", name = ""] = parts;
  if (parts.length !== 3 || !isSafeId(collectionId) || !isSafeId(recordId) || !/^[a-z0-9][a-z0-9.-]*$/.test(name)) return null;
  return join(root, collectionId, recordId, name);
}

/**
 * Answers one request under the sources API: `POST /<collection>/<record>?name=<file name>` keeps the
 * body as a file for the record and answers with its path; `GET /<path>` sends a kept file.
 */
export async function answerSources(root: string, accept: readonly string[], method: string, url: string, body: AsyncIterable<Uint8Array | string>, reply: Reply): Promise<void> {
  const [path = "", query = ""] = url.split("?");
  const trimmed = path.replace(/^\/+/, "");
  if (method === "GET") {
    const file = sourceFile(root, trimmed);
    if (!file || !(await isFile(file))) return reply.json(404, { error: `No file ${trimmed}` });
    return reply.file(file, contentTypeOf(file));
  }
  if (method !== "POST") return notAllowed(method, url, reply);
  const [collectionId = "", recordId = "", ...rest] = trimmed.split("/");
  const name = new URLSearchParams(query).get("name") ?? "";
  if (rest.length > 0 || !name) return reply.json(400, { error: "Send the file to /<collection>/<record>?name=<its name>" });
  try {
    reply.json(201, { file: await keepFile(root, collectionId, recordId, name, body, accept) });
  } catch (error) {
    if (!(error instanceof FileRefused)) throw error;
    reply.json(400, { error: error.message });
  }
}

async function isFile(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isFile();
  } catch {
    return false;
  }
}

/** A Vite plugin that keeps and serves source files on the local dev server, in the folder given. */
export function sourcesApi(root: string, accept: readonly string[]): Plugin {
  return localApi("sources-api", SOURCES_API, (request, reply) => answerSources(root, accept, request.method ?? "GET", request.url ?? "/", request, reply));
}
