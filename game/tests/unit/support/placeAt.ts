import type { Box } from "../../../src/presentation/space/spot";
import { Place } from "../../../src/presentation/ui/place";

/** A part of a screen that stands where this says each time it is asked, with no page to stand on. */
export function placeAt(where: () => Box | null): Place {
  const place = new Place();
  place.drawnAs({ box: where, hasKeys: () => false, layUnseen: () => () => undefined, steer: () => () => undefined });
  return place;
}

/** A part of a screen that takes no room. */
export const nowhere = (): Place => placeAt(() => null);
