import { isJsonObject } from "../json.ts";
import type { Json } from "../json.ts";

export type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

const NOTHING_THERE = 404;

/** A request that sends this as JSON. */
export const sending = (method: "POST" | "PUT", body: Json): RequestInit => ({ method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

/** One of the APIs of the editor's local server, under its own address. */
export class HttpApi {
  private readonly baseUrl: string;
  private readonly fetch: Fetch;

  constructor(baseUrl: string, fetch: Fetch) {
    this.baseUrl = baseUrl;
    this.fetch = fetch;
  }

  /** The address of something under the API, by the names that lead to it. */
  url(...names: readonly string[]): string {
    return [this.baseUrl, ...names.map(encodeURIComponent)].join("/");
  }

  /** What the server answers there. Where it refuses, this fails with the reason it gives, or its number where it gives none. */
  async ask(url: string, init?: RequestInit): Promise<Json> {
    return answerOf(await this.fetch(url, init));
  }

  /** The same, or null where the server has nothing. */
  async askIfThere(url: string): Promise<Json> {
    const response = await this.fetch(url);
    return response.status === NOTHING_THERE ? null : answerOf(response);
  }

  /** The same, of an answer that has a text under this name. */
  async askFor(name: string, url: string, init?: RequestInit): Promise<string> {
    const body = await this.ask(url, init);
    const text = isJsonObject(body) ? body[name] : null;
    if (typeof text !== "string") throw new Error(`The server's answer has no ${name}`);
    return text;
  }
}

async function answerOf(response: Response): Promise<Json> {
  const body = (await response.json().catch(() => null)) as Json;
  if (!response.ok) throw new Error(isJsonObject(body) && typeof body["error"] === "string" ? body["error"] : `HTTP ${response.status}`);
  return body;
}
