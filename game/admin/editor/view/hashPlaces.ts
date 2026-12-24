import { placeFromHash, placeToHash } from "../places.ts";
import type { Place, PlaceKeeper } from "../places.ts";

/** Keeps the place in the address after `#`, so a reload or a bookmark comes back to it. */
export function hashPlaces(window: Window): PlaceKeeper {
  return {
    get: () => placeFromHash(window.location.hash),
    set: (place: Place) => window.history.pushState(null, "", placeToHash(place)),
  };
}
