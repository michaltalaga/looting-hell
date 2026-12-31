import { isThere } from "../road/gathering";
import type { Beside, Standing } from "../road/ground";
import { besideOf } from "../road/ground";
import type { Component, ComponentName, Components } from "./components";

/** Somebody or something in the camp, with the components they have. */
export interface Bearer {
  readonly id: string;
  readonly components: Components;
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
  return among.flatMap(({ id, components, standing, scale, level, whose, placeBeside }) => {
    const said = listed<Component<Name>>(components[name]).filter((says) => isThere(says, level ?? 1));
    const at = said.length > 0 ? standing() : null;
    const placed = (thing: Standing, { beside }: Component<Name>) => (beside ? placeBeside?.(beside) ?? besideOf(thing, beside, scale) : thing);
    return at ? said.map((says) => ({ id, ...(whose !== undefined && { whose }), at: placed(at, says), says })) : [];
  });
}

/** Who and what has components in a camp at this moment. Systems ask only this, so none of them knows what kind of thing it finds. */
export class CampBearers {
  private settled: readonly Bearer[] = [];
  private readonly forNow = new Set<Bearer>();

  /** These belong to the camp as it is from now on. */
  settle(bearers: readonly Bearer[]): void {
    this.settled = bearers;
  }

  /** Has somebody or something bear components for as long as what goes on lasts, such as those who carry a stretcher. Returns what ends it. */
  give(bearer: Bearer): () => void {
    this.forNow.add(bearer);
    return () => {
      this.forNow.delete(bearer);
    };
  }

  /** Whoever and whatever has this component now. */
  with<Name extends ComponentName>(name: Name): readonly Found<Name>[] {
    return bearersOf(name, [...this.settled, ...this.forNow]);
  }
}

const isList = <Item>(said: Item | readonly Item[]): said is readonly Item[] => Array.isArray(said);
const listed = <Item>(said: Item | readonly Item[] | undefined): readonly Item[] => (said === undefined ? [] : isList(said) ? said : [said]);
