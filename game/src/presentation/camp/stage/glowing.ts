import type { GlowingPiece } from "../../battle/stage/scenery/glowingPieces";
import { glowOf } from "../../battle/stage/scenery/glowingPieces";
import type { CampLook } from "../road/campLook";
import { isScenery } from "../road/gathering";
import type { GroundPoint } from "../road/ground";
import { isThereWith } from "../road/sceneryNow";
import { placeMatrix } from "../road/thing";

/** What shines by itself along the road while there are just these drolleries, such as lamps. Where the band gathers its own lamp does, whatever that hangs from. */
export function glowingAlongTheRoad({ roadside, propLook }: Pick<CampLook, "roadside" | "propLook">, drolleries: readonly string[], heightAt: (at: GroundPoint) => number): readonly GlowingPiece[] {
  return roadside.filter(isScenery).filter((thing) => isThereWith(thing, drolleries)).flatMap((thing) => {
    const prop = propLook(thing.model);
    return prop ? glowOf(prop, placeMatrix({ ...thing, height: heightAt(thing) })) : [];
  });
}
