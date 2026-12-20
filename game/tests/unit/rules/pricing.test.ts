import { describe, expect, it } from "vitest";
import type { PricedFighter } from "../../../src/domain/rules/pricing";
import { PointsPricing } from "../../../src/rules/standard/pricing";

const pricing = new PointsPricing();
const knife = { range: 1, attacks: 3, strength: 3, damage: 1, critical: 3 };
const mallet = { range: 1, attacks: 3, strength: 5, damage: 2, critical: 5 };
const arquebus = { range: 12, attacks: 2, strength: 4, damage: 3, critical: 6 };
const peasant: PricedFighter = { stats: { move: 4, toughness: 3, wounds: 9, size: 2 }, weapons: [knife], abilities: [] };
const ability = { id: "riot", name: "Riot", rule: "" };

describe("the points price list", () => {
  it("prices a sturdier fighter higher", () => {
    expect(pricing.price({ ...peasant, stats: { ...peasant.stats, wounds: 20 } })).toBeGreaterThan(pricing.price(peasant));
    expect(pricing.price({ ...peasant, stats: { ...peasant.stats, toughness: 5 } })).toBeGreaterThan(pricing.price(peasant));
  });

  it("prices a harder-hitting or longer-reaching weapon higher", () => {
    expect(pricing.price({ ...peasant, weapons: [mallet] })).toBeGreaterThan(pricing.price(peasant));
    expect(pricing.price({ ...peasant, weapons: [{ ...knife, range: 6 }] })).toBeGreaterThan(pricing.price(peasant));
  });

  it("counts a second weapon for less than if it were the only one", () => {
    const both = pricing.price({ ...peasant, weapons: [arquebus, knife] });
    expect(both).toBeGreaterThan(pricing.price({ ...peasant, weapons: [arquebus] }));
    expect(both - pricing.price({ ...peasant, weapons: [arquebus] })).toBeLessThan(pricing.price(peasant) - pricing.price({ ...peasant, weapons: [] }));
  });

  it("adds to the price for each ability", () => {
    expect(pricing.price({ ...peasant, abilities: [ability, ability] })).toBeGreaterThan(pricing.price({ ...peasant, abilities: [ability] }));
    expect(pricing.price({ ...peasant, abilities: [ability] })).toBeGreaterThan(pricing.price(peasant));
  });

  it("gives round prices, and nothing for a fighter with nothing", () => {
    expect(pricing.price(peasant) % 5).toBe(0);
    expect(pricing.price({ stats: {}, weapons: [], abilities: [] })).toBe(0);
  });
});
