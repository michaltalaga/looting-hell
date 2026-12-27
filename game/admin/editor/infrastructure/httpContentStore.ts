import type { ContentStore } from "../contentStore.ts";
import { idOf } from "../json.ts";
import type { JsonObject } from "../json.ts";
import type { Fetch } from "./httpApi.ts";
import { HttpApi, sending } from "./httpApi.ts";

/** Content kept in files by the editor's local server, over its API. */
export class HttpContentStore implements ContentStore {
  private readonly api: HttpApi;

  constructor(baseUrl: string, fetch: Fetch) {
    this.api = new HttpApi(baseUrl, fetch);
  }

  async load(collectionId: string): Promise<readonly JsonObject[]> {
    return (await this.api.ask(this.api.url(collectionId))) as readonly JsonObject[];
  }

  async save(collectionId: string, record: JsonObject): Promise<void> {
    await this.api.ask(this.api.url(collectionId, idOf(record)), sending("PUT", record));
  }
}
