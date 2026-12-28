import type { ModelUrl } from "./modelCatalogue";

/** What the id of a prop made anew in the grim figures' style begins with, before its plain one's own id. */
const GRIM = "grim-";
export const grimId = (plainId: string): string => `${GRIM}${plainId}`;
export const isGrimId = (id: string): boolean => id.startsWith(GRIM);

/** Finds each prop's grim model in place of its plain one, where one was made, or only of those props that `turnsGrim` tells; everything else is where it was. */
export function grimScenery(modelUrl: ModelUrl, turnsGrim: (propId: string) => boolean = () => true): ModelUrl {
  return (collection, id) => (collection === "props" && turnsGrim(id) ? modelUrl(collection, grimId(id)) : null) ?? modelUrl(collection, id);
}
