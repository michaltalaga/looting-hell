import type { TraitKind } from "../../../domain/battle/ports/traitKind";
import { bleed, bloodless } from "./bleed";
import { knockBack } from "./knockBack";
import { lame } from "./lame";
import { loads } from "./loads";
import { nails } from "./nails";
import { numb } from "./numb";
import { ring } from "./ring";
import { stab } from "./stab";
import { stun } from "./stun";
import { surround } from "./surround";
import { unseen } from "./unseen";

/** Every kind of trait there is; which weapons and people have one is content. */
export const TRAIT_KINDS: readonly TraitKind[] = [stun, bleed, bloodless, knockBack, loads, ring, stab, lame, nails, numb, surround, unseen];
