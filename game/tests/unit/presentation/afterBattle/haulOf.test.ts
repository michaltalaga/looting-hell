// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import type { ClientModel } from "../../../../src/application/view/awaitingModel";
import type { LootLineModel } from "../../../../src/application/view/viewModel";
import { clientTag } from "../../../../src/presentation/afterBattle/awaitingTag";
import { haulOf } from "../../../../src/presentation/afterBattle/haulOf";
import { elementOf } from "../../../../src/presentation/dom/ui/pageSurface";
import { box } from "../../../../src/presentation/ui/pieces";

const line = (lootId: string, funds: number, more: Partial<LootLineModel> = {}): LootLineModel => ({ lootId, isCoin: false, pieces: 1, by: null, inBothArms: false, isPay: false, isTakenHome: false, name: lootId, detail: "", funds, amount: `+${funds}`, ...more });
const CLIENT: ClientModel = { villagerId: "fence", name: "Lambrecht", trade: "Fence", waits: "Waits", verdict: "Pays", isServed: true, takes: null };
const haul = (loot: readonly LootLineModel[], client: ClientModel | null = null) => haulOf({ loot, client, customs: null, total: { label: "", funds: 0, currency: "gold", ifNothing: "" } }, box({}), { client: client && clientTag(client), customs: null });

describe("what a battle brought, as it is shown", () => {
  it("is every thing by itself, each with its own price and its share of all of its kind", () => {
    const { finds } = haul([line("painting", 120, { by: "a", inBothArms: true }), line("chalice", 160, { by: "b", pieces: 2 })]);
    expect(finds.map(({ lootId, spoil, share, funds, by, inArms }) => [lootId, spoil, share, funds, by, inArms])).toEqual([
      ["painting", 0, 1, 120, "a", true],
      ["chalice", 1, 0.5, 80, "b", false],
      ["chalice", 1, 0.5, 80, "b", false],
    ]);
    expect(finds.map(({ price }) => elementOf(price.piece).textContent)).toEqual(["120 gold", "80 gold", "80 gold"]);
  });

  it("is one thing for a chest of coins that was carried out, however many are in it, and is seen as that chest, not as loose coin", () => {
    expect(haul([line("coin", 90, { isCoin: true, pieces: 90, by: "a", inBothArms: true })]).finds).toMatchObject([{ inArms: true, isCoin: false }]);
    expect(haul([line("coin", 90, { isCoin: true, pieces: 90, isPay: true })]).finds).toMatchObject([{ inArms: false, isCoin: true }]);
  });

  it("tells what the client pays with from what is sold, where there is a client", () => {
    const loot = [line("coin", 60, { isCoin: true, pieces: 60, isPay: true }), line("toe", 90, { isPay: true, pieces: 2 }), line("candlestick", 40)];
    const special = haul(loot, CLIENT);
    expect(special.pay.map(({ lootId, spoil, share, pieces, isCoin }) => [lootId, spoil, share, pieces, isCoin])).toEqual([["coin", 0, 1, 60, true], ["toe", 1, 1, 2, false]]);
    expect(special.finds.map(({ spoil }) => spoil)).toEqual([2]);
    expect(special.client).toMatchObject({ villagerId: "fence", isServed: true, takes: null });
    const ordinary = haul(loot);
    expect(ordinary.pay).toEqual([]);
    expect(ordinary.finds.map(({ spoil }) => spoil)).toEqual([0, 1, 1, 2]);
  });

  it("leaves out what the client takes home, as that is neither paid nor sold", () => {
    const { pay, finds } = haul([line("toe", 0, { isPay: true, isTakenHome: true }), line("candlestick", 40)], CLIENT);
    expect(pay).toEqual([]);
    expect(finds.map(({ lootId, spoil }) => [lootId, spoil])).toEqual([["candlestick", 1]]);
  });
});
