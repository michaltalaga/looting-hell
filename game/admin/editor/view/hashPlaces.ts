import { placeFromHash, placeToHash } from "./editorApp.ts";
import type { Place, PlaceKeeper } from "./editorApp.ts";

/** Keeps the place in the address after `#`, so a reload or a bookmark comes back to it. */
export function hashPlaces(window: Window): PlaceKeeper {
  return {
    get: () => placeFromHash(window.location.hash),
    set: (place: Place) => window.history.pushState(null, "", placeToHash(place)),
  };
}
