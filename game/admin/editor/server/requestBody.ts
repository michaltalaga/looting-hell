import type { IncomingMessage } from "node:http";
import type { Json } from "../json.ts";

/** A request bigger than this is a mistake, not content. */
const MAX_BODY_BYTES = 1_000_000;

/** The request's body, or null when it is too big. */
export async function readBody(request: IncomingMessage): Promise<string | null> {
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

/** A body read as JSON, or undefined when it isn't. */
export function parsedJson(body: string): Json | undefined {
  try {
    return JSON.parse(body) as Json;
  } catch {
    return undefined;
  }
}
