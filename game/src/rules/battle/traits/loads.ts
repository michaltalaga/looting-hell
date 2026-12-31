import type { TraitKind } from "../../../domain/battle/ports/traitKind";
import { numberOf } from "../../../domain/battle/trait";

/** A weapon that is loaded before a battle, and after each shot has to be again: that takes so many `points`. */
export const loads: TraitKind = { id: "loads", numbers: ["points"], loading: (trait) => numberOf(trait, "points") };
