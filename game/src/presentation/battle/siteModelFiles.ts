import type { ModelFiles } from "./modelCatalogue";
import { modelPath } from "./modelCatalogue";

/** The models the pipeline made, read over HTTP from where the game is served. */
export function siteModelFiles(fetchFromSite: (url: string) => Promise<Response>): ModelFiles {
  return {
    async made(collection) {
      const response = await fetchFromSite(modelPath(collection, "made").replace(/\.glb$/, ".json"));
      return response.ok ? new Set(Object.keys((await response.json()) as object)) : new Set();
    },
    async read(url) {
      const response = await fetchFromSite(url);
      if (!response.ok) throw new Error(`${url}: ${response.status}`);
      return new Uint8Array(await response.arrayBuffer());
    },
  };
}
