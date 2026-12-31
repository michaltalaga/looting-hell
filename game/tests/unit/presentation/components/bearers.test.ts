import { describe, expect, it } from "vitest";
import type { BearerOf } from "../../../../src/presentation/components/bearers";
import { Bearers, having } from "../../../../src/presentation/components/bearers";

interface Kinds {
  readonly rings: { readonly loud: number };
  readonly hears: object;
}

const BELL: BearerOf<Kinds> = { id: "bell", components: { rings: { loud: 3 } } };
const TOWER: BearerOf<Kinds> = { id: "tower", components: { rings: [{ loud: 1 }, { loud: 2 }], hears: {} } };
const found = (borne: readonly { readonly bearer: { readonly id: string }; readonly says: unknown }[]) => borne.map(({ bearer, says }) => [bearer.id, says]);

function settled(): Bearers<Kinds, BearerOf<Kinds>> {
  const bearers = new Bearers<Kinds, BearerOf<Kinds>>();
  bearers.settle([BELL, TOWER]);
  return bearers;
}

describe("bearers of components", () => {
  it("are found by what they have, once for each of a kind", () => {
    expect(found(having<Kinds, BearerOf<Kinds>, "rings">("rings", [BELL, TOWER]))).toEqual([["bell", { loud: 3 }], ["tower", { loud: 1 }], ["tower", { loud: 2 }]]);
    expect(found(settled().bearing("hears"))).toEqual([["tower", {}]]);
  });

  it("have what a system gives them beside their own, until it says otherwise", () => {
    const bearers = settled();
    bearers.put("bell", "hears", {});
    bearers.put("tower", "rings", { loud: 9 });
    expect(found(bearers.bearing("hears"))).toEqual([["tower", {}], ["bell", {}]]);
    bearers.put("tower", "rings", { loud: 8 });
    expect(found(bearers.bearing("rings")).at(-1)).toEqual(["tower", { loud: 8 }]);
    expect(bearers.givenTo("tower", "rings")).toEqual({ loud: 8 });
    bearers.put("tower", "rings", null);
    expect(found(bearers.bearing("rings"))).toHaveLength(3);
    expect(bearers.givenTo("tower", "rings")).toBeNull();
    expect(found(bearers.bearing("hears"))).toHaveLength(2);
  });

  it("lose what a system gave them once they are gone, even if they come back", () => {
    const bearers = settled();
    bearers.put("bell", "hears", {});
    bearers.settle([TOWER]);
    bearers.settle([BELL, TOWER]);
    expect(found(bearers.bearing("hears"))).toEqual([["tower", {}]]);
  });

  it("are in the scene for as long as somebody has them there, whatever settles meanwhile", () => {
    const bearers = new Bearers<Kinds, BearerOf<Kinds>>();
    const end = bearers.give(BELL);
    bearers.put("bell", "hears", {});
    bearers.settle([TOWER]);
    expect(found(bearers.bearing("hears"))).toEqual([["tower", {}], ["bell", {}]]);
    end();
    expect(found(bearers.bearing("rings"))).toEqual([["tower", { loud: 1 }], ["tower", { loud: 2 }]]);
  });
});
