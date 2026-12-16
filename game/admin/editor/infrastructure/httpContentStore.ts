import type { ContentStore } from "../contentStore.ts";
import type { JsonObject } from "../json.ts";

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

/** Content kept in files by the editor's local server, over its API. */
export class HttpContentStore implements ContentStore {
  private readonly baseUrl: string;
  private readonly fetch: Fetch;

  constructor(baseUrl: string, fetch: Fetch) {
    this.baseUrl = baseUrl;
    this.fetch = fetch;
  }

  async load(collectionId: string): Promise<readonly JsonObject[]> {
    return (await this.request(`${this.baseUrl}/${encodeURIComponent(collectionId)}`)) as readonly JsonObject[];
  }

  async save(collectionId: string, record: JsonObject): Promise<void> {
    const id = typeof record["id"] === "string" ? record["id"] : "";
    await this.request(`${this.baseUrl}/${encodeURIComponent(collectionId)}/${encodeURIComponent(id)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(record),
    });
  }

  private async request(url: string, init?: RequestInit): Promise<unknown> {
    const response = await this.fetch(url, init);
    const body: unknown = await response.json();
    if (!response.ok) {
      const error = typeof body === "object" && body !== null && "error" in body ? String(body.error) : `HTTP ${response.status}`;
      throw new Error(error);
    }
    return body;
  }
}
