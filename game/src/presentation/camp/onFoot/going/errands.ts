import type { Placement } from "../../road/arrangeBand";
import type { Bound, Errand } from "./goer";

/** Somebody who is to be there instead of where they were to be. */
function instead(own: Placement, errand: Errand): Bound {
  const { up: _up, atLeisure: _atLeisure, brings: _brings, ...who }: Bound = own;
  return { ...who, ...errand };
}

/** Where everybody belongs, and who is sent elsewhere for now. */
export class Errands {
  private own: ReadonlyMap<string, Placement> = new Map();
  private readonly elsewhere = new Map<string, Bound>();

  /** Everybody belongs here from now on; whoever is sent elsewhere stays so. */
  settle(all: readonly Placement[]): void {
    this.own = new Map(all.map((own) => [own.id, own]));
  }

  /** Where somebody belongs, wherever they are sent for now; null for nobody known here. */
  ownPlaceOf(id: string): Placement | null {
    return this.own.get(id) ?? null;
  }

  /** Where somebody is to be now. */
  boundOf(own: Placement): Bound {
    return this.elsewhere.get(own.id) ?? own;
  }

  isElsewhere(id: string): boolean {
    return this.elsewhere.has(id);
  }

  /** Sends somebody elsewhere, or with null back to where they belong; says where they are to be from now on. */
  send(own: Placement, errand: Errand | null): Bound {
    if (!errand) {
      this.elsewhere.delete(own.id);
      return own;
    }
    const bound = instead(own, errand);
    this.elsewhere.set(own.id, bound);
    return bound;
  }

  /** Has somebody belong in another place from now on; says where. */
  moveOn(own: Placement, stop: Errand): Bound {
    const bound = instead(own, stop);
    this.own = new Map([...this.own, [own.id, bound]]);
    return bound;
  }

  /** Whoever was sent elsewhere has been found a place right beside it, as there was no room on the very spot. */
  foundPlace(bound: Bound): void {
    if (this.elsewhere.has(bound.id)) this.elsewhere.set(bound.id, bound);
  }
}
