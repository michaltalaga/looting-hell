import { findRecruit } from "../../src/domain/model/warband.ts";
import type { BandStart } from "../../src/domain/rules/bandStart.ts";

/** The same start without any fighter of this type, but with the gold they would have cost, so that the band is as rich as any other and only makes do without them. */
export function startWithout(start: BandStart, typeId: string): BandStart {
  const isThat = ({ recruitId }: { readonly recruitId: string }) => recruitId === typeId;
  return {
    ...start,
    roster: (type) => start.roster(type).filter((starter) => !isThat(starter)),
    extraFunds: (type) => start.extraFunds(type) + start.roster(type).filter(isThat).length * (findRecruit(type, typeId)?.cost ?? 0),
  };
}
