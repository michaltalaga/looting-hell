import type { IncomingMessage } from "node:http";
import { isJsonObject } from "../json.ts";
import type { Json, JsonObject } from "../json.ts";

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

/** An order to make something: a body that says what from, as `from`, or null when it isn't one. */
export function orderIn(body: string): (JsonObject & { readonly from: Json }) | null {
  const order = parsedJson(body);
  return isJsonObject(order) && order["from"] !== undefined ? { ...order, from: order["from"] } : null;
}

/** What a page is told whose body is no such order. */
export const NO_ORDER = { error: "The body must be JSON with what to make it from, as `from`" };
