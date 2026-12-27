import type { SourceFiles } from "../sourceFiles.ts";
import type { Fetch } from "./httpApi.ts";
import { HttpApi } from "./httpApi.ts";

/** Source files kept by the editor's local server, over its API. */
export class HttpSourceFiles implements SourceFiles {
  private readonly api: HttpApi;

  constructor(baseUrl: string, fetch: Fetch) {
    this.api = new HttpApi(baseUrl, fetch);
  }

  add(collectionId: string, recordId: string, file: Blob, name: string): Promise<string> {
    return this.api.askFor("file", `${this.api.url(collectionId, recordId)}?name=${encodeURIComponent(name)}`, { method: "POST", body: file });
  }

  url(path: string): string {
    return this.api.url(...path.split("/"));
  }
}
