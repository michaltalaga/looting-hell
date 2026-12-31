import type { TraitKind } from "../../../domain/battle/ports/traitKind";
import { numberOf } from "../../../domain/battle/trait";

/** Walks softly: whoever keeps watch notices them only up to `share` of the usual distance. */
export const unseen: TraitKind = { id: "unseen", numbers: ["share"], noticedWithin: (trait) => numberOf(trait, "share") };
