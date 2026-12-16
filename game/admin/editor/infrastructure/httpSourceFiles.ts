import { isJsonObject } from "../json.ts";
import type { Json } from "../json.ts";
import type { SourceFiles } from "../sourceFiles.ts";
import type { Fetch } from "./httpJobs.ts";

/** Source files kept by the editor's local server, over its API. */
export class HttpSourceFiles implements SourceFiles {
  private readonly baseUrl: string;
  private readonly fetch: Fetch;

  constructor(baseUrl: string, fetch: Fetch) {
    this.baseUrl = baseUrl;
    this.fetch = fetch;
  }

  async add(collectionId: string, recordId: string, file: Blob, name: string): Promise<string> {
    const response = await this.fetch(`${this.baseUrl}/${encodeURIComponent(collectionId)}/${encodeURIComponent(recordId)}?name=${encodeURIComponent(name)}`, { method: "POST", body: file });
    const body = (await response.json()) as Json;
    if (response.ok && isJsonObject(body) && typeof body["file"] === "string") return body["file"];
    throw new Error(isJsonObject(body) && typeof body["error"] === "string" ? body["error"] : `The server refused (HTTP ${response.status})`);
  }

  url(path: string): string {
    return `${this.baseUrl}/${path.split("/").map(encodeURIComponent).join("/")}`;
  }
}
