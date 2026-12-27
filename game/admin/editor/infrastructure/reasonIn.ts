import { isJsonObject } from "../json.ts";
import type { Json } from "../json.ts";

/** Why the local server refused, as its answer says, or by its number where it doesn't. */
export function reasonIn(body: Json, response: Response): string {
  return isJsonObject(body) && typeof body["error"] === "string" ? body["error"] : `HTTP ${response.status}`;
}
