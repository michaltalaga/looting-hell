import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Plugin } from "vite";
import { GALLERY_API } from "../api.ts";
import { PICTURE_FILE } from "../catalogue.ts";

/** The catalogue's file, beside the pictures in the gallery's folder. */
export const CATALOGUE_FILE = "catalogue.json";

const CONTENT_TYPES: Readonly<Record<string, string>> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };

export interface GalleryResponse {
  readonly status: number;
  readonly type: string;
  readonly body: string | Uint8Array;
}

/**
 * Answers one request under the gallery API: `GET /` gives the catalogue, `GET /<file>` one picture
 * beside it. Only plain file names are served, so nothing outside the folder can be read.
 */
export async function answerGalleryRequest(folder: string, method: string, path: string): Promise<GalleryResponse> {
  const name = decodeURIComponent(path.split("?")[0] ?? "").replace(/^\/+/, "");
  if (method !== "GET") return text(405, `${method} isn't allowed in the gallery`);
  if (name !== "" && !PICTURE_FILE.test(name)) return text(404, `No picture at ${path}`);
  try {
    if (name === "") return { status: 200, type: "application/json", body: await readFile(join(folder, CATALOGUE_FILE), "utf8") };
    return { status: 200, type: CONTENT_TYPES[name.split(".").pop() ?? ""] ?? "application/octet-stream", body: await readFile(join(folder, name)) };
  } catch (error) {
    if (isMissingFile(error)) return text(404, `No ${name || CATALOGUE_FILE} in the gallery's folder`);
    throw error;
  }
}

/** A Vite plugin that serves the gallery's folder on the local dev server. */
export function galleryApi(folder: string): Plugin {
  return {
    name: "gallery-api",
    configureServer(server) {
      server.middlewares.use(GALLERY_API, (request, response) => {
        void respond(folder, request, response);
      });
    },
  };
}

async function respond(folder: string, request: IncomingMessage, response: ServerResponse): Promise<void> {
  const answer = await answerGalleryRequest(folder, request.method ?? "GET", request.url ?? "/").catch((error: unknown) => text(500, error instanceof Error ? error.message : String(error)));
  response.statusCode = answer.status;
  response.setHeader("Content-Type", answer.type);
  response.end(answer.body);
}

function text(status: number, message: string): GalleryResponse {
  return { status, type: "text/plain; charset=utf-8", body: message };
}

function isMissingFile(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT";
}
