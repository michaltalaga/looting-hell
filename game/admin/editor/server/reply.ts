import { createReadStream } from "node:fs";
import type { ServerResponse } from "node:http";
import type { Json } from "../json.ts";
import { messageOf } from "../messageOf.ts";

/** How the local server answers: plain JSON, or a file. */
export interface Reply {
  json(status: number, body: Json): void;
  file(path: string, contentType?: string): void;
}

/** Refuses a way of asking that an address doesn't take. */
export function notAllowed(method: string, path: string, reply: Reply): void {
  reply.json(405, { error: `${method} isn't allowed at ${path}` });
}

/** Answers over HTTP, and says so where answering failed. */
export function httpReply(response: ServerResponse): Reply & { failed(error: unknown): void } {
  const json = (status: number, body: Json) => {
    response.statusCode = status;
    response.setHeader("Content-Type", "application/json");
    response.setHeader("Cache-Control", "no-store");
    response.end(JSON.stringify(body));
  };
  /** An answer already on its way can only be cut off, so the page doesn't take a part of it for the whole. */
  const failed = (error: unknown) => {
    if (response.headersSent) response.destroy();
    else json(500, { error: messageOf(error) });
  };
  return {
    json,
    failed,
    file(path, contentType = "application/octet-stream") {
      const file = createReadStream(path);
      file.once("open", () => {
        response.statusCode = 200;
        response.setHeader("Content-Type", contentType);
        response.setHeader("Cache-Control", "no-store");
        file.pipe(response);
      });
      file.once("error", failed);
      response.once("close", () => file.destroy());
    },
  };
}
