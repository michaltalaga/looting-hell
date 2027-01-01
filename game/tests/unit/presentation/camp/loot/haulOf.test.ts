// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import type { ClientModel, LootLineModel } from "../../../../../src/application/view/haulModel";
import { haulOf } from "../../../../../src/presentation/camp/loot/haulOf";
import { elementOf } from "../../../../../src/presentation/dom/ui/pageSurface";

const line = (lootId: string, funds: number, more: Partial<LootLineModel> = {}): LootLineModel => ({ lootId, isCoin: false, pieces: 1, by: null, inBothArms: false, isPay: false, isTakenHome: false, takenTo: null, name: lootId, detail: "", funds, amount: `+${funds}`, ...more });
const CLIENT: ClientModel = { villagerId: "fence", name: "Lambrecht", trade: "Fence", waits: "Waits", verdict: "Pays", isServed: true, takes: null };
const haul = (loot: readonly LootLineModel[], client: ClientModel | null = null) => haulOf({ loot, client, currency: "gold" });

describe("what a battle brought, as the camp shows it", () => {
  it("is every thing by itself, each with its own price and its share of all of its kind", () => {
    const { finds } = haul([line("painting", 120, { by: "a", inBothArms: true }), line("chalice", 160, { by: "b", pieces: 2 })]);
    expect(finds.map(({ lootId, share, funds, by, inArms }) => [lootId, share, funds, by, inArms])).toEqual([
      ["painting", 1, 120, "a", true],
      ["chalice", 0.5, 80, "b", false],
      ["chalice", 0.5, 80, "b", false],
    ]);
    expect(finds.map(({ price }) => elementOf(price.piece).textContent)).toEqual(["120 gold", "80 gold", "80 gold"]);
  });

  it("is one thing for a chest of coins that was carried out, however many are in it, and is seen as that chest, not as loose coin", () => {
    expect(haul([line("coin", 90, { isCoin: true, pieces: 90, by: "a", inBothArms: true })]).finds).toMatchObject([{ inArms: true, isCoin: false, funds: 90 }]);
    expect(haul([line("coin", 90, { isCoin: true, pieces: 90, by: "a" })]).finds).toMatchObject([{ inArms: false, isCoin: true, funds: 90 }]);
  });

  it("tells what the client pays with from what is sold", () => {
    const { client, finds } = haul([line("coin", 60, { isCoin: true, pieces: 60, isPay: true }), line("toe", 90, { isPay: true, pieces: 2 }), line("candlestick", 40)], CLIENT);
    expect(client).toMatchObject({ villagerId: "fence", isServed: true, takes: null });
    expect(client?.pays.map(({ lootId, share, pieces, isCoin }) => [lootId, share, pieces, isCoin])).toEqual([["coin", 1, 60, true], ["toe", 1, 2, false]]);
    expect(finds.map(({ lootId }) => lootId)).toEqual(["candlestick"]);
  });

  it("leaves out pay with nobody there who pays it, and what the client takes home, as neither is seen to come to the band", () => {
    const pay = line("coin", 60, { isCoin: true, isPay: true });
    expect(haul([pay, line("candlestick", 40)])).toMatchObject({ client: null, finds: [{ lootId: "candlestick" }] });
    expect(haul([line("toe", 0, { isPay: true, isTakenHome: true })], CLIENT)).toMatchObject({ client: { pays: [] }, finds: [] });
  });
});
