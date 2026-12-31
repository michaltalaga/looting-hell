import type { BearerOf } from "../../components/bearers";
import { Bearers, having } from "../../components/bearers";
import { isThere } from "../road/gathering";
import type { Beside, Standing } from "../road/ground";
import { besideOf } from "../road/ground";
import type { Component, ComponentName, PlacedComponents } from "./components";

/** Somebody or something in the camp, with the components they have. */
export interface Bearer extends BearerOf<PlacedComponents> {
  /** Where they are at this moment; null while they are nowhere to be seen. */
  readonly standing: () => Standing | null;
  /** How many times its made size it is drawn. */
  readonly scale?: number;
  /** For a building, the level it has now. */
  readonly level?: number;
  /** For a grave, who of the dead lies in it, by id. */
  readonly whose?: string;
  /** Where a place beside them is, if not simply there: a grave's keeps off the fence. */
  readonly placeBeside?: (beside: Beside) => Standing;
}

/** A component as a system finds it: which bearer has it, where, and what is said of it. */
export interface Found<Name extends ComponentName> {
  readonly id: string;
  readonly whose?: string;
  readonly at: Standing;
  readonly says: Component<Name>;
}

/** Whoever and whatever has a component among these, and where each is at this moment. */
export function bearersOf<Name extends ComponentName>(name: Name, among: readonly Bearer[]): readonly Found<Name>[] {
  return placed(having<PlacedComponents, Bearer, Name>(name, among));
}

/** Who and what has components in a camp at this moment, each found where it is. */
export class CampBearers extends Bearers<PlacedComponents, Bearer> {
  /** Whoever and whatever has this component now. */
  with<Name extends ComponentName>(name: Name): readonly Found<Name>[] {
    return placed(this.bearing(name));
  }
}

/** Where each of these is, but for what isn't there at the level its building has now, or is nowhere to be seen. */
function placed<Name extends ComponentName>(borne: readonly { readonly bearer: Bearer; readonly says: Component<Name> }[]): readonly Found<Name>[] {
  return borne.flatMap(({ bearer: { id, whose, standing, scale, level, placeBeside }, says }) => {
    const thing = isThere(says, level ?? 1) ? standing() : null;
    if (!thing) return [];
    const at = says.beside ? placeBeside?.(says.beside) ?? besideOf(thing, says.beside, scale) : thing;
    return [{ id, ...(whose !== undefined && { whose }), at, says }];
  });
}
