import { createReadStream } from "node:fs";
import type { ServerResponse } from "node:http";
import type { Json } from "../json.ts";

/** How the local server answers: plain JSON, or a file. */
export interface Reply {
  json(status: number, body: Json): void;
  file(path: string, contentType?: string): void;
}

/** Answers over HTTP. */
export function httpReply(response: ServerResponse): Reply {
  return {
    json(status, body) {
      response.statusCode = status;
      response.setHeader("Content-Type", "application/json");
      response.setHeader("Cache-Control", "no-store");
      response.end(JSON.stringify(body));
    },
    file(path, contentType = "application/octet-stream") {
      response.statusCode = 200;
      response.setHeader("Content-Type", contentType);
      response.setHeader("Cache-Control", "no-store");
      createReadStream(path).pipe(response);
    },
  };
}
