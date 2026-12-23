import type { ModelUrl } from "./modelCatalogue";

/** What the id of a prop made anew in the grim figures' style begins with, before its plain one's own id. */
const GRIM = "grim-";

/** Finds each prop's grim model in place of its plain one, where one was made; everything else is where it was. */
export function grimScenery(modelUrl: ModelUrl): ModelUrl {
  return (collection, id) => (collection === "props" ? modelUrl(collection, `${GRIM}${id}`) : null) ?? modelUrl(collection, id);
}
