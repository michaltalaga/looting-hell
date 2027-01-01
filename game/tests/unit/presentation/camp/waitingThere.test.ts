import { describe, expect, it } from "vitest";
import { waitingLife } from "../../../../src/presentation/camp/road/waitingThere";
import { LOOK } from "./campFixtures";

const at = (life: Parameters<typeof waitingLife>[1]["life"]) => waitingLife(LOOK.waiting, { id: "smithy", comer: "smith", life });

describe("the plot of a building that somebody waits for", () => {
  it("has them on it, and a place for what it is to be built with and for what else they are brought", () => {
    const { keepers, components } = at({});
    expect(keepers?.map(({ villager }) => villager)).toEqual(["smith"]);
    expect([components?.stows].flat().map((stows) => stows?.whose)).toEqual(["smithy", "smith"]);
  });

  it("has things bought there already where they will be later, and nobody else at work", () => {
    expect(at({}).components?.buys).toBeUndefined();
    const buying = at({ keepers: [{ villager: "smith", x: 0, out: 1, turn: 0, doing: "count" }], posts: [{ x: 1, out: 1, turn: 0, doing: "stand", suits: ["rioter"] }], components: { buys: { wide: 9 } } });
    expect(buying.components?.buys).toEqual(LOOK.waiting.buys);
    expect([buying.keepers?.length, buying.posts]).toEqual([1, undefined]);
  });
});
