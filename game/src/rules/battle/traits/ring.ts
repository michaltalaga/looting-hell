import type { TraitKind } from "../../../domain/battle/ports/traitKind";
import { numberOf } from "../../../domain/battle/trait";

/** A bell rung, and no blow: whoever keeps watch and hears it comes to see. It takes so many `points` in a fight. */
export const ring: TraitKind = { id: "ring", numbers: ["points"], asked: "call", points: (trait) => numberOf(trait, "points") };
