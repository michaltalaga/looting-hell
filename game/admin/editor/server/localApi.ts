import type { IncomingMessage, ServerResponse } from "node:http";
import type { Plugin } from "vite";
import { httpReply } from "./reply.ts";
import type { Reply } from "./reply.ts";
import { readBody } from "./requestBody.ts";

/** What answers one API's requests: with the request itself, whose address is relative to the API's own. */
export type AnswerRequest = (request: IncomingMessage, reply: Reply) => Promise<void> | void;
/** What answers one API's requests by their method, their address and their body, read whole. */
export type AnswerBody = (method: string, path: string, body: string, reply: Reply) => Promise<void> | void;

/**
 * A Vite plugin that serves one API on the local dev server, under its own path. Whatever goes wrong as it answers, such as an
 * upload cut off or a file gone meanwhile, the page is told, and the server, which may be the game's too, goes on.
 */
export function localApi(name: string, path: string, answer: AnswerRequest): Plugin {
  return {
    name,
    configureServer(server) {
      server.middlewares.use(path, (request, response) => {
        void answered(request, response, answer);
      });
    },
  };
}

/** The names an address under an API leads through, without what is asked after them. */
export function namesOf(path: string): string[] {
  return path.split("?")[0]?.split("/").filter(Boolean) ?? [];
}

/** Reads a request's body for what answers it; one too big is refused. */
export function withBody(answer: AnswerBody): AnswerRequest {
  return async (request, reply) => {
    const body = await readBody(request);
    if (body === null) return reply.json(413, { error: "The body is too big" });
    await answer(request.method ?? "GET", request.url ?? "/", body, reply);
  };
}

async function answered(request: IncomingMessage, response: ServerResponse, answer: AnswerRequest): Promise<void> {
  const reply = httpReply(response);
  try {
    await answer(request, reply);
  } catch (error) {
    reply.failed(error);
  }
}
