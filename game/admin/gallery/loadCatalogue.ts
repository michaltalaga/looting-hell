import { readCatalogue } from "./catalogue.ts";
import type { CatalogueReading } from "./catalogue.ts";

type Fetch = (url: string) => Promise<Response>;

/** Reads the catalogue from the gallery's local server. */
export async function loadCatalogue(url: string, fetch: Fetch): Promise<CatalogueReading> {
  const response = await fetch(url);
  if (!response.ok) return { problems: [`The catalogue couldn't be read: ${await response.text()}`] };
  try {
    return readCatalogue(JSON.parse(await response.text()));
  } catch {
    return { problems: ["The catalogue isn't JSON"] };
  }
}
