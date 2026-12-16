import { isJsonObject } from "../json.ts";
import type { Json } from "../json.ts";
import type { MadeFiles, MakeResult } from "../madeFiles.ts";

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

/** Files made by the editor's local server, over its API: a make streams the tool's lines as they come. */
export class HttpMadeFiles implements MadeFiles {
  private readonly baseUrl: string;
  private readonly fetch: Fetch;

  constructor(baseUrl: string, fetch: Fetch) {
    this.baseUrl = baseUrl;
    this.fetch = fetch;
  }

  async madeFrom(collectionId: string): Promise<ReadonlyMap<string, Json>> {
    const response = await this.fetch(`${this.baseUrl}/${encodeURIComponent(collectionId)}`);
    const body = (await response.json()) as Json;
    if (!response.ok || !isJsonObject(body)) throw new Error(`What ${collectionId} files were made from couldn't be read (HTTP ${response.status})`);
    return new Map(Object.entries(body));
  }

  async make(collectionId: string, recordId: string, from: Json, onLine: (line: string) => void): Promise<MakeResult> {
    const response = await this.fetch(this.fileUrl(collectionId, recordId), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ from }) });
    if (!response.ok || !response.body) return { failed: `The server refused (HTTP ${response.status})` };
    let result: MakeResult = { failed: "The server stopped before the file was made" };
    for await (const line of jsonLines(response.body)) {
      if (!isJsonObject(line)) continue;
      if (typeof line["say"] === "string") onLine(line["say"]);
      if (line["made"] === true) result = { made: true };
      if (typeof line["failed"] === "string") result = { failed: line["failed"] };
    }
    return result;
  }

  fileUrl(collectionId: string, recordId: string): string {
    return `${this.baseUrl}/${encodeURIComponent(collectionId)}/${encodeURIComponent(recordId)}`;
  }
}

/** Each line of a stream of JSON lines, parsed, as it arrives. */
async function* jsonLines(body: ReadableStream<Uint8Array>): AsyncGenerator<Json> {
  const decoder = new TextDecoder();
  let pending = "";
  for await (const chunk of body) {
    pending += decoder.decode(chunk, { stream: true });
    const lines = pending.split("\n");
    pending = lines.pop() ?? "";
    for (const line of lines) if (line.trim()) yield JSON.parse(line) as Json;
  }
  if (pending.trim()) yield JSON.parse(pending) as Json;
}
