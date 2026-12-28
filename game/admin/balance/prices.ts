import type { Change } from "../../balance/changes/change.ts";
import type { WarbandType } from "../../src/domain/model/warband.ts";

/** A price that can be tried otherwise: which number of the content it is, and what it is there. */
export interface Price {
  readonly change: Pick<Change, "of" | "field">;
  readonly now: number;
}

const keyOf = ({ change }: Price) => `${change.of.join("/")}.${change.field.join(".")}`;

/** What it costs to hire a fighter of a type, and what one is paid for a mission; the pay only where the type has its own, as the usual pay is everybody's. */
export function pricesOf({ id: warbandId, recruits }: WarbandType, typeId: string): { readonly cost: Price | null; readonly wage: Price | null } {
  const recruit = recruits.find(({ id }) => id === typeId);
  const of = [warbandId, typeId];
  return {
    cost: recruit?.hireable ? { change: { of, field: ["cost"] }, now: recruit.cost } : null,
    wage: recruit?.wage ? { change: { of, field: ["wage", "mission"] }, now: recruit.wage.mission } : null,
  };
}

/** The prices that whoever is at the page tries in place of the content's. They change nothing in the files. */
export class TriedPrices {
  private readonly tried = new Map<string, { readonly price: Price; readonly to: number }>();

  /** What a price is to be: what was typed for it, or what it is. */
  of(price: Price): number {
    return this.tried.get(keyOf(price))?.to ?? price.now;
  }

  /** Tries another price; the one it has already tries nothing. */
  try(price: Price, to: number): void {
    if (to === price.now) this.tried.delete(keyOf(price));
    else this.tried.set(keyOf(price), { price, to });
  }

  forget(): void {
    this.tried.clear();
  }

  changes(): readonly Change[] {
    return [...this.tried.values()].map(({ price, to }) => ({ ...price.change, to, isTimes: false }));
  }
}
