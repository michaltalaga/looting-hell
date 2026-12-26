import type { FighterLikeness } from "../camp/road/campLook";

/** Somebody who fell, as they look once their fate is known: marked by the lasting injury it left them, if it left one. */
export function scarred({ recruitId, lastingInjuries, scar }: Required<FighterLikeness> & { readonly scar: string | null }): FighterLikeness {
  return { recruitId, lastingInjuries: scar === null ? lastingInjuries : [...lastingInjuries, scar] };
}
